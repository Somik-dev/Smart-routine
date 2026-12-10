import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { validAdminEditPin } from "@/lib/admin-pin";
import { writeAdminAudit } from "@/lib/admin-audit";
import { departmentKey, ensureDepartmentCatalog } from "@/lib/departments";
import { ACADEMIC_YEARS, LEVELS, clashes, minutes, programLevelLabel, type ClassEntry } from "@/lib/models";
import { normalizeDigits, normalizeRegistrationNumber, normalizeStudentRoll } from "@/lib/student-identifiers";

const honoursSubjects = ["বাংলা", "ইংরেজি", "রাষ্ট্রবিজ্ঞান", "ইসলামের ইতিহাস", "ইতিহাস", "দর্শন", "অর্থনীতি", "হিসাববিজ্ঞান", "ব্যবস্থাপনা", "উদ্ভিদবিজ্ঞান", "প্রাণিবিজ্ঞান", "গণিত", "পদার্থবিজ্ঞান", "রসায়ন"];
const degreePrograms = ["B.A.", "B.S.S.", "B.Sc.", "B.B.S."];
const studentYears = ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ", "১ম পর্ব", "শেষ বর্ষ"] as const;

const teacherSchema = z.object({
  name: z.string().trim().min(2).max(120),
  designation: z.string().trim().min(2).max(120),
  department: z.string().trim().min(2).max(100),
  code: z.string().trim().max(60).optional().default(""),
  batch: z.string().trim().max(80).optional().default(""),
  pds: z.string().trim().max(80).optional().default(""),
  district: z.string().trim().max(100).optional().default(""),
  joiningDate: z.string().trim().optional().default(""),
  postingInfo: z.string().trim().max(180).optional().default(""),
  employmentStatus: z.enum(["active", "leave", "newly_joined"]).optional().default("active"),
  phone: z.string().trim().max(40).optional().default(""),
  imageUrl: z.union([z.url(), z.literal("")]).optional().default("").refine((value) => !value || new URL(value).protocol === "https:", "ছবির URL HTTPS হতে হবে"),
  birthDate: z.string().trim().optional().default(""),
  prlDate: z.string().trim().optional().default(""),
});

const classSchema = z.object({
  day: z.number().int().min(0).max(6),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  title: z.string().trim().min(2).max(160),
  level: z.enum(LEVELS),
  batch: z.string().trim().min(1).max(100),
  academicSession: z.string().trim().regex(/^\d{4}-(?:\d{2}|\d{4})$/),
  year: z.enum(ACADEMIC_YEARS),
  section: z.string().trim().min(1).max(30),
  room: z.string().trim().min(1).max(80),
  teacherName: z.string().trim().min(2).max(120),
  department: z.string().trim().max(100).optional().default(""),
  type: z.enum(["theory", "lab", "practical"]),
}).refine((value) => {
  const validTime = (time: string) => { const [hour, minute] = time.split(":").map(Number); return hour < 24 && minute < 60; };
  return validTime(value.start) && validTime(value.end) && minutes(value.start) < minutes(value.end);
}, { message: "ক্লাসের শুরু ও শেষের সময় যাচাই করুন" }).refine((value) => value.level !== "একাদশ" && value.level !== "দ্বাদশ" || value.year === value.level, { message: "HSC-এর স্তর ও বর্ষ এক হতে হবে: একাদশ বা দ্বাদশ" });

const studentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  programType: z.enum(["honours", "degree_pass", "masters"]),
  program: z.string().trim().min(2).max(30),
  subject: z.string().trim().min(2).max(80),
  academicSession: z.string().trim().regex(/^\d{4}-(?:\d{2}|\d{4})$/),
  registrationNumber: z.string().trim().min(4).max(40),
  year: z.enum(studentYears),
  section: z.string().trim().min(1).max(30),
  roll: z.string().trim().min(1).max(40),
});

type ImportRow = { rowNumber: number; data: unknown };
type RowError = { rowNumber: number; message: string };

function validPin(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}

function setupCode() {
  const code = randomBytes(8).toString("hex").toUpperCase();
  return { code, hash: createHash("sha256").update(code).digest("hex") };
}

function rowNumber(row: ImportRow, index: number) {
  return Number.isInteger(row?.rowNumber) && row.rowNumber > 0 ? row.rowNumber : index + 2;
}

function validationError(row: ImportRow, index: number, error: z.ZodError): RowError {
  return { rowNumber: rowNumber(row, index), message: error.issues[0]?.message ?? "তথ্য যাচাই হয়নি" };
}

export async function POST(request: NextRequest) {
  const { user, role, department } = await currentRole();
  if (role !== "admin" && role !== "department_head") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  if (role === "admin" && !validPin(request)) return NextResponse.json({ error: "Admin PIN ভুল" }, { status: 403 });

  const body = await request.json().catch(() => null);
  if (!body || !["teachers", "classes", "students"].includes(body.kind) || !Array.isArray(body.rows)) return NextResponse.json({ error: "Import-এর তথ্য ঠিক নয়" }, { status: 400 });
  if (role === "admin" && body.kind !== "classes") return NextResponse.json({ error: "Admin শুধু HSC ক্লাস রুটিন import করতে পারবেন" }, { status: 403 });
  const maxRows = body.kind === "students" ? 200 : 500;
  if (body.rows.length < 1 || body.rows.length > maxRows) return NextResponse.json({ error: `একবারে ১ থেকে ${maxRows}টি row import করা যাবে` }, { status: 400 });
  if (body.kind === "teachers" && role !== "admin") return NextResponse.json({ error: "শিক্ষক profile শুধু Admin import করতে পারবেন" }, { status: 403 });
  if (body.kind === "students" && role !== "department_head") return NextResponse.json({ error: "শিক্ষার্থী profile শুধু বিভাগীয় প্রধান import করতে পারবেন" }, { status: 403 });

  return body.kind === "teachers"
    ? importTeachers(body.rows as ImportRow[], user!.id)
    : body.kind === "students"
      ? importStudents(body.rows as ImportRow[], department, user!.id)
      : importClasses(body.rows as ImportRow[], role, department, user!.id);
}

async function importStudents(rows: ImportRow[], department: string, actorId: string) {
  if (!department) return NextResponse.json({ error: "বিভাগীয় account-এর বিভাগ পাওয়া যায়নি" }, { status: 400 });
  const errors: RowError[] = [];
  const parsedRows: { rowNumber: number; data: z.infer<typeof studentSchema> }[] = [];
  rows.forEach((row, index) => {
    const source = row?.data && typeof row.data === "object" ? row.data as Record<string, unknown> : {};
    const result = studentSchema.safeParse({
      ...source,
      academicSession: typeof source.academicSession === "string" ? normalizeDigits(source.academicSession.trim()) : source.academicSession,
      roll: typeof source.roll === "string" ? normalizeDigits(source.roll.trim()) : typeof source.roll === "number" ? String(source.roll) : source.roll,
      registrationNumber: typeof source.registrationNumber === "string" ? normalizeRegistrationNumber(source.registrationNumber) : typeof source.registrationNumber === "number" ? String(source.registrationNumber) : source.registrationNumber,
    });
    if (!result.success) errors.push(validationError(row, index, result.error));
    else parsedRows.push({ rowNumber: rowNumber(row, index), data: result.data });
  });

  const validRows: typeof parsedRows = [];
  const seen = new Set<string>();
  for (const row of parsedRows) {
    const { programType, program, subject, year } = row.data;
    const validProgram = programType === "honours"
      ? program === "Honours" && honoursSubjects.includes(subject) && ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ"].includes(year)
      : programType === "degree_pass"
        ? degreePrograms.includes(program) && program === subject && ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ"].includes(year)
        : program === "Masters" && honoursSubjects.includes(subject) && ["১ম পর্ব", "শেষ বর্ষ"].includes(year);
    if (!validProgram) {
      errors.push({ rowNumber: row.rowNumber, message: "কোর্স, বিষয় বা বর্ষের নির্বাচন মিলছে না" });
      continue;
    }
    if ((programType === "honours" || programType === "masters") && subject !== department) {
      errors.push({ rowNumber: row.rowNumber, message: "বিভাগীয় প্রধান শুধু নিজের বিভাগের শিক্ষার্থী যোগ করতে পারবেন" });
      continue;
    }
    const registrationNumber = row.data.registrationNumber.toUpperCase();
    const key = `${row.data.academicSession}|${registrationNumber}`;
    if (seen.has(key)) {
      errors.push({ rowNumber: row.rowNumber, message: "এই ফাইলে একই session ও registration number একাধিকবার আছে" });
      continue;
    }
    seen.add(key);
    validRows.push({ ...row, data: { ...row.data, registrationNumber } });
  }

  const registrations = validRows.map(({ data }) => ({ academicSession: data.academicSession, registrationNumber: data.registrationNumber }));
  const existing = registrations.length ? await db.collection("students").find({ $or: registrations }, { projection: { academicSession: 1, registrationNumber: 1 } }).toArray() : [];
  const existingKeys = new Set(existing.map((student) => `${student.academicSession}|${student.registrationNumber}`));
  const cleanRows = validRows.filter((row) => {
    const key = `${row.data.academicSession}|${row.data.registrationNumber}`;
    if (!existingKeys.has(key)) return true;
    errors.push({ rowNumber: row.rowNumber, message: "এই session ও registration number আগে থেকেই আছে" });
    return false;
  });

  const now = new Date();
  const prepared = cleanRows.map(({ rowNumber: sourceRow, data }) => {
    const prefix = data.programType === "honours" ? "অনার্স" : data.programType === "degree_pass" ? "ডিগ্রি" : "মাস্টার্স";
    return {
      sourceRow,
      document: {
        name: data.name,
        email: "",
        department,
        batch: `${prefix} ${data.year}`,
        roll: normalizeDigits(data.roll.trim()),
        programType: data.programType,
        program: data.program,
        subject: data.subject,
        year: data.year,
        academicSession: data.academicSession,
        section: data.section,
        registrationNumber: data.registrationNumber,
        nameSearch: data.name.trim().toLocaleLowerCase(),
        registrationSearch: normalizeRegistrationNumber(data.registrationNumber),
        rollSearch: normalizeStudentRoll(data.roll),
        createdAt: now,
        updatedAt: now,
      },
    };
  });

  const successful = new Set<number>();
  if (prepared.length) {
    try {
      const result = await db.collection("students").insertMany(prepared.map((item) => item.document), { ordered: false });
      Object.keys(result.insertedIds).forEach((key) => successful.add(Number(key)));
    } catch (error) {
      const bulk = error as { writeErrors?: { index: number; code?: number }[]; insertedIds?: Record<number, unknown> };
      if (!bulk.writeErrors) throw error;
      Object.keys(bulk.insertedIds ?? {}).forEach((key) => successful.add(Number(key)));
      for (const writeError of bulk.writeErrors) {
        const item = prepared[writeError.index];
        if (item) errors.push({ rowNumber: item.sourceRow, message: writeError.code === 11000 ? "এই session ও registration number আগে থেকেই আছে" : "এই row database-এ সংরক্ষণ করা যায়নি" });
      }
    }
  }

  if (successful.size) await writeAdminAudit({ actorId, action: "create", entity: "bulk_import", entityId: new ObjectId().toString(), summary: `${successful.size}টি শিক্ষার্থী record import`, undoable: false });
  return NextResponse.json({ imported: successful.size, errors }, { status: 201 });
}

async function importTeachers(rows: ImportRow[], actorId: string) {
  await ensureDepartmentCatalog();
  const errors: RowError[] = [];
  const parsedRows: { rowNumber: number; data: z.infer<typeof teacherSchema> }[] = [];
  rows.forEach((row, index) => {
    const result = teacherSchema.safeParse(row?.data);
    if (!result.success) errors.push(validationError(row, index, result.error));
    else parsedRows.push({ rowNumber: rowNumber(row, index), data: result.data });
  });

  const seen = new Set<string>();
  for (const row of parsedRows) {
    const key = `${row.data.department.toLocaleLowerCase()}|${row.data.name.toLocaleLowerCase()}`;
    if (seen.has(key)) errors.push({ rowNumber: row.rowNumber, message: "এই ফাইলে একই নাম ও বিভাগের শিক্ষক একাধিকবার আছে" });
    seen.add(key);
  }
  const departments = [...new Set(parsedRows.map((row) => row.data.department))];
  if (departments.length) {
    const registeredDepartments = await db.collection("departments").find({ key: { $in: departments.map(departmentKey) } }, { projection: { key: 1, name: 1 } }).toArray();
    const registeredNames = new Map(registeredDepartments.map((department) => [String(department.key), String(department.name)]));
    for (const row of parsedRows) {
      const registeredName = registeredNames.get(departmentKey(row.data.department));
      if (!registeredName) errors.push({ rowNumber: row.rowNumber, message: "বিভাগের তালিকায় নেই; Admin-এর বিভাগ ব্যবস্থাপনা থেকে আগে বিভাগ যোগ করুন" });
      else row.data.department = registeredName;
    }
    const existing = await db.collection("teachers").find({ department: { $in: departments } }, { projection: { name: 1, department: 1 } }).toArray();
    const existingKeys = new Set(existing.map((teacher) => `${String(teacher.department).toLocaleLowerCase()}|${String(teacher.name).replace(/^\[ডেমো\]\s*/, "").toLocaleLowerCase()}`));
    for (const row of parsedRows) {
      const key = `${row.data.department.toLocaleLowerCase()}|${row.data.name.toLocaleLowerCase()}`;
      if (existingKeys.has(key)) errors.push({ rowNumber: row.rowNumber, message: "এই শিক্ষক profile আগে থেকেই আছে" });
    }
  }
  if (errors.length) return NextResponse.json({ error: "কিছু row-তে ভুল আছে; কোনো তথ্য import হয়নি", errors }, { status: 400 });

  const now = new Date();
  const codes: { name: string; code: string }[] = [];
  const documents = parsedRows.map(({ data }) => {
    const generated = setupCode();
    codes.push({ name: data.name, code: generated.code });
    return { ...data, email: "", activationCodeHash: generated.hash, activationExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), createdAt: now, updatedAt: now };
  });
  await db.collection("teachers").insertMany(documents, { ordered: true });
  await writeAdminAudit({ actorId, action: "create", entity: "bulk_import", entityId: new ObjectId().toString(), summary: `${documents.length}টি শিক্ষক profile import`, undoable: false });
  return NextResponse.json({ imported: documents.length, setupCodes: codes }, { status: 201 });
}

async function importClasses(rows: ImportRow[], role: string, department: string, actorId: string) {
  const errors: RowError[] = [];
  const parsedRows: { rowNumber: number; data: z.infer<typeof classSchema> }[] = [];
  rows.forEach((row, index) => {
    const source = row?.data && typeof row.data === "object" ? row.data as Record<string, unknown> : {};
    const data = role === "department_head" ? { ...source, department: source.department || department } : source;
    const result = classSchema.safeParse(data);
    if (!result.success) errors.push(validationError(row, index, result.error));
    else parsedRows.push({ rowNumber: rowNumber(row, index), data: result.data });
  });
  if (role === "department_head" && !department) return NextResponse.json({ error: "বিভাগীয় account-এর বিভাগ পাওয়া যায়নি" }, { status: 400 });
  for (const row of parsedRows) {
    if (role === "admin" && ((row.data.level !== "একাদশ" && row.data.level !== "দ্বাদশ") || row.data.year !== row.data.level)) errors.push({ rowNumber: row.rowNumber, message: "Admin শুধু একাদশ ও দ্বাদশ শ্রেণির HSC রুটিন import করতে পারবেন" });
    if (role === "admin" && !row.data.department) errors.push({ rowNumber: row.rowNumber, message: "শিক্ষক খুঁজতে বিভাগ দিতে হবে" });
    if (role === "department_head" && row.data.department !== department) errors.push({ rowNumber: row.rowNumber, message: "বিভাগীয় প্রধান শুধু নিজের বিভাগের ক্লাস import করতে পারবেন" });
  }

  const departments = [...new Set(parsedRows.map((row) => row.data.department))];
  const teacherDocs = departments.length ? await db.collection("teachers").find({ department: { $in: departments } }, { projection: { name: 1, department: 1 } }).toArray() : [];
  const teacherDepartments = new Map(teacherDocs.map((teacher) => [teacher._id.toString(), String(teacher.department ?? "")]));
  const teacherMap = new Map<string, string[]>();
  for (const teacher of teacherDocs) {
    const key = `${String(teacher.department).toLocaleLowerCase()}|${String(teacher.name).replace(/^\[ডেমো\]\s*/, "").toLocaleLowerCase()}`;
    teacherMap.set(key, [...(teacherMap.get(key) ?? []), teacher._id.toString()]);
  }
  const resolved: { rowNumber: number; data: z.infer<typeof classSchema>; teacherId: string }[] = [];
  for (const row of parsedRows) {
    const key = `${row.data.department.toLocaleLowerCase()}|${row.data.teacherName.toLocaleLowerCase()}`;
    const matches = teacherMap.get(key) ?? [];
    if (matches.length !== 1) {
      errors.push({ rowNumber: row.rowNumber, message: matches.length ? "এই নাম ও বিভাগে একাধিক শিক্ষক আছে" : "এই নাম ও বিভাগের শিক্ষক profile পাওয়া যায়নি" });
      continue;
    }
    resolved.push({ ...row, teacherId: matches[0] });
  }

  const existingDocs = await db.collection("classes").find({ day: { $in: [...new Set(parsedRows.map((row) => row.data.day))] } }).toArray();
  const occupied = existingDocs.map((doc) => ({ ...doc, id: doc._id.toString() } as unknown as ClassEntry));
  const cleanRows: { rowNumber: number; document: Omit<ClassEntry, "id"> }[] = [];
  for (const row of resolved) {
    const next = { ...row.data, teacherId: row.teacherId, id: `import-row-${row.rowNumber}` } as ClassEntry;
    const conflict = occupied.find((entry) => clashes(entry, next));
    if (conflict) {
      const reason = conflict.teacherId === next.teacherId && conflict.room.trim().toLocaleLowerCase() === next.room.trim().toLocaleLowerCase() ? "একই শিক্ষক ও কক্ষ" : conflict.teacherId === next.teacherId ? "একই শিক্ষক" : "একই কক্ষ";
      errors.push({ rowNumber: row.rowNumber, message: `সময় সংঘর্ষ: ${programLevelLabel(conflict.level)} · ${conflict.title} (${conflict.start}–${conflict.end}, ${conflict.room}) · ${reason}` });
      continue;
    }
    occupied.push(next);
    const document: Omit<ClassEntry, "id"> = {
      day: row.data.day, start: row.data.start, end: row.data.end, title: row.data.title,
      level: row.data.level, batch: row.data.batch, academicSession: row.data.academicSession,
      year: row.data.year, section: row.data.section, room: row.data.room,
      teacherId: row.teacherId, type: row.data.type,
    };
    cleanRows.push({ rowNumber: row.rowNumber, document });
  }
  if (errors.length) return NextResponse.json({ error: "কিছু row-তে ভুল বা সংঘর্ষ আছে; কোনো ক্লাস import হয়নি", errors }, { status: 400 });

  const inserted = await db.collection("classes").insertMany(cleanRows.map((row) => row.document), { ordered: true });
  await db.collection("teacher_alerts").insertMany(cleanRows.map((row, index) => ({
    teacherId: row.document.teacherId,
    department: teacherDepartments.get(row.document.teacherId) ?? "",
    title: "নতুন ক্লাস রুটিনে যোগ হয়েছে",
    body: `${row.document.title} · ${row.document.start}–${row.document.end} · ${row.document.room}`,
    createdAt: new Date(),
    classId: inserted.insertedIds[index].toString(),
  })));
  await writeAdminAudit({ actorId, action: "create", entity: "bulk_import", entityId: new ObjectId().toString(), summary: `${inserted.insertedCount}টি ক্লাস routine import`, undoable: false });
  return NextResponse.json({ imported: inserted.insertedCount }, { status: 201 });
}

