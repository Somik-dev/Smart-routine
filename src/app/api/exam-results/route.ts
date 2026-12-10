import { NextRequest, NextResponse } from "next/server";
import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { validAdminEditPin } from "@/lib/admin-pin";
import { writeAdminAudit } from "@/lib/admin-audit";
import { normalizeRegistrationNumber, normalizeStudentRoll } from "@/lib/student-identifiers";

const PAGE_SIZE = 50;
const resultRowSchema = z.object({
  rowNumber: z.coerce.number().int().positive().optional(),
  roll: z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(1).max(40)),
  registrationNumber: z.union([z.string(), z.number()]).transform(String).pipe(z.string().trim().min(4).max(40)),
  marksObtained: z.preprocess((value) => typeof value === "string" && !value.trim() ? Number.NaN : value, z.coerce.number().finite().min(0).max(10000)),
  status: z.enum(["present", "absent"]).default("present"),
});
const publishSchema = z.object({ examId: z.string().regex(/^[a-f\d]{24}$/i), action: z.enum(["publish", "unpublish"]) });

function safePin(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}

function cohortFilter(exam: Document): Document | null {
  const required = ["department", "programType", "program", "academicSession", "batch", "year", "section"];
  if (required.some((key) => typeof exam[key] !== "string" || !exam[key])) return null;
  return Object.fromEntries(required.map((key) => [key, exam[key]]));
}

async function getAccessibleExam(examId: string, role: string, department: string) {
  if (!ObjectId.isValid(examId)) return null;
  const exam = await db.collection("exams").findOne({ _id: new ObjectId(examId) });
  if (!exam) return null;
  if (role !== "admin" && (!department || exam.department !== department)) return null;
  return exam;
}

export async function GET(request: NextRequest) {
  const { role, department } = await currentRole();
  if (role !== "admin" && role !== "department_head") return NextResponse.json({ error: "Admin বা বিভাগীয় প্রধান ফলাফল দেখতে পারবেন" }, { status: 403 });
  const params = request.nextUrl.searchParams;
  const examId = params.get("examId") ?? "";
  const cursor = params.get("cursor");
  if (cursor && !ObjectId.isValid(cursor)) return NextResponse.json({ error: "পৃষ্ঠা cursor সঠিক নয়" }, { status: 400 });
  const exam = await getAccessibleExam(examId, role, department);
  if (!exam) return NextResponse.json({ error: "পরীক্ষা পাওয়া যায়নি বা অনুমতি নেই" }, { status: 404 });
  const baseFilter = cohortFilter(exam);
  if (!baseFilter) return NextResponse.json({ error: "এই পরীক্ষায় session, program, বর্ষ ও section নির্ধারণ করুন" }, { status: 409 });
  const filter: Document = { ...baseFilter };

  const search = (params.get("q") ?? "").trim().slice(0, 100);
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const upper = search.toLocaleUpperCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { nameSearch: { $regex: `^${escaped.toLocaleLowerCase()}` } },
      { rollSearch: { $regex: `^${escaped.toLocaleLowerCase()}` } },
      { registrationSearch: { $regex: `^${upper}` } },
    ];
  }
  const pageFilter: Document = { ...filter, ...(cursor ? { _id: { $lt: new ObjectId(cursor) } } : {}) };
  const studentCollection = db.collection("students");
  const resultCollection = db.collection("exam_results");
  const [students, totalCount, entryCount] = await Promise.all([
    studentCollection.find(pageFilter).sort({ _id: -1 }).limit(PAGE_SIZE + 1).project({ name: 1, roll: 1, registrationNumber: 1 }).toArray(),
    studentCollection.countDocuments(baseFilter),
    resultCollection.countDocuments({ examId }),
  ]);
  const hasMore = students.length > PAGE_SIZE;
  const page = students.slice(0, PAGE_SIZE);
  const studentIds = page.map((student) => student._id.toString());
  const results = studentIds.length ? await resultCollection.find({ examId, studentId: { $in: studentIds } }).toArray() : [];
  const byStudent = new Map(results.map((result) => [String(result.studentId), result]));
  const publishedAt = exam.resultsPublishedAt instanceof Date ? exam.resultsPublishedAt.toISOString() : null;

  return NextResponse.json({
    exam: {
      id: exam._id.toString(), title: exam.title, department: exam.department, level: exam.level,
      batch: exam.batch, programType: exam.programType, program: exam.program,
      academicSession: exam.academicSession, year: exam.year, section: exam.section,
      totalMarks: exam.totalMarks, passMarks: exam.passMarks,
    },
    students: page.map((student) => {
      const result = byStudent.get(student._id.toString());
      return {
        id: student._id.toString(), name: student.name, roll: student.roll,
        registrationNumber: student.registrationNumber,
        marksObtained: typeof result?.marksObtained === "number" ? result.marksObtained : null,
        status: result?.status === "absent" ? "absent" : result ? "present" : null,
      };
    }),
    totalCount,
    entryCount,
    publishedAt,
    nextCursor: hasMore ? page.at(-1)?._id.toString() ?? null : null,
  });
}

export async function POST(request: NextRequest) {
  const { user, role, department } = await currentRole();
  const admin = role === "admin" && safePin(request);
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু পরীক্ষার রুটিন পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (!admin && role !== "department_head") return NextResponse.json({ error: role === "admin" ? "Admin PIN ভুল" : "শুধু বিভাগীয় প্রধান নম্বর দিতে পারবেন" }, { status: 403 });
  if (!user) return NextResponse.json({ error: "লগইন প্রয়োজন" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "তথ্য ঠিক নয়" }, { status: 400 });
  const candidate = body as Record<string, unknown>;
  const examId = typeof candidate.examId === "string" ? candidate.examId : "";
  const rowsRaw = candidate.rows;
  if (!Array.isArray(rowsRaw) || rowsRaw.length < 1 || rowsRaw.length > 200) return NextResponse.json({ error: "একবারে ১ থেকে ২০০টি নম্বর দিন" }, { status: 400 });
  const exam = await getAccessibleExam(examId, role, department);
  if (!exam) return NextResponse.json({ error: "পরীক্ষা পাওয়া যায়নি বা অনুমতি নেই" }, { status: 404 });
  if (exam.resultsPublishedAt) return NextResponse.json({ error: "প্রকাশিত ফল সম্পাদনার আগে ফল প্রকাশ বাতিল করুন" }, { status: 409 });
  const cohort = cohortFilter(exam);
  if (!cohort) return NextResponse.json({ error: "এই পরীক্ষায় session, program, বর্ষ ও section নির্ধারণ করুন" }, { status: 409 });

  const errors: { rowNumber: number; message: string }[] = [];
  const parsedRows: { rowNumber: number; roll: string; registrationNumber: string; marksObtained: number; status: "present" | "absent" }[] = [];
  rowsRaw.forEach((raw, index) => {
    const rowNumber = raw && typeof raw === "object" && "rowNumber" in raw && Number.isInteger(Number(raw.rowNumber)) ? Number(raw.rowNumber) : index + 2;
    const parsed = resultRowSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push({ rowNumber, message: parsed.error.issues[0]?.message ?? "নম্বর যাচাই হয়নি" });
      return;
    }
    const normalized = {
      rowNumber: parsed.data.rowNumber ?? rowNumber,
      roll: parsed.data.roll,
      registrationNumber: parsed.data.registrationNumber,
      marksObtained: parsed.data.marksObtained,
      status: parsed.data.status,
    };
    if (normalized.marksObtained > Number(exam.totalMarks)) {
      errors.push({ rowNumber: normalized.rowNumber, message: `পূর্ণ নম্বর ${exam.totalMarks}-এর বেশি দেওয়া যাবে না` });
      return;
    }
    if (normalized.status === "absent" && normalized.marksObtained !== 0) {
      errors.push({ rowNumber: normalized.rowNumber, message: "অনুপস্থিত শিক্ষার্থীর নম্বর ০ দিতে হবে" });
      return;
    }
    parsedRows.push(normalized);
  });

  const seen = new Set<string>();
  const uniqueRows = parsedRows.filter((row) => {
    const key = `${normalizeStudentRoll(row.roll)}|${normalizeRegistrationNumber(row.registrationNumber)}`;
    if (!seen.has(key)) { seen.add(key); return true; }
    errors.push({ rowNumber: row.rowNumber, message: "এই roll ও registration এই ফাইলে একাধিকবার আছে" });
    return false;
  });
  const matchFilters = uniqueRows.map((row) => ({
    ...cohort,
    rollSearch: { $in: [...new Set([normalizeStudentRoll(row.roll), row.roll.trim().toLocaleLowerCase()])] },
    registrationSearch: { $in: [...new Set([normalizeRegistrationNumber(row.registrationNumber), row.registrationNumber.trim().toLocaleUpperCase()])] },
  }));
  const matchedStudents = matchFilters.length ? await db.collection("students").find({ $or: matchFilters }, { projection: { _id: 1, roll: 1, registrationNumber: 1, rollSearch: 1, registrationSearch: 1 } }).toArray() : [];
  const studentsByKey = new Map<string, Document[]>();
  for (const student of matchedStudents) {
    const key = `${normalizeStudentRoll(String(student.rollSearch ?? student.roll ?? ""))}|${normalizeRegistrationNumber(String(student.registrationSearch ?? student.registrationNumber ?? ""))}`;
    studentsByKey.set(key, [...(studentsByKey.get(key) ?? []), student]);
  }

  const operations: { updateOne: { filter: Document; update: Document; upsert: true } }[] = [];
  const operationRows: typeof uniqueRows = [];
  for (const row of uniqueRows) {
    const key = `${normalizeStudentRoll(row.roll)}|${normalizeRegistrationNumber(row.registrationNumber)}`;
    const matches = studentsByKey.get(key) ?? [];
    if (matches.length !== 1) {
      errors.push({ rowNumber: row.rowNumber, message: matches.length ? "এই roll ও registration-এ একাধিক শিক্ষার্থী আছে" : "এই cohort-এ roll ও registration মেলেনি" });
      continue;
    }
    const studentId = matches[0]._id.toString();
    const now = new Date();
    operations.push({ updateOne: {
      filter: { examId, studentId },
      update: { $set: { examId, studentId, department: exam.department, academicSession: exam.academicSession, marksObtained: row.marksObtained, status: row.status, enteredBy: user.id, updatedAt: now }, $setOnInsert: { createdAt: now } },
      upsert: true,
    } });
    operationRows.push(row);
  }

  let imported = 0;
  if (operations.length) {
    try {
      const write = await db.collection("exam_results").bulkWrite(operations, { ordered: false });
      imported = write.matchedCount + write.upsertedCount;
    } catch (error) {
      const bulk = error as { writeErrors?: { index: number; code?: number }[]; result?: { matchedCount?: number; modifiedCount?: number; upsertedCount?: number } };
      if (!bulk.writeErrors) throw error;
      imported = (bulk.result?.matchedCount ?? 0) + (bulk.result?.upsertedCount ?? 0);
      for (const writeError of bulk.writeErrors) {
        const row = operationRows[writeError.index];
        if (row) errors.push({ rowNumber: row.rowNumber, message: writeError.code === 11000 ? "এই পরীক্ষায় এই শিক্ষার্থীর নম্বর আগে থেকেই সংরক্ষিত" : "নম্বর database-এ রাখা যায়নি" });
      }
    }
  }
  if (imported) await writeAdminAudit({ actorId: user.id, action: "update", entity: "exam", entityId: examId, summary: `${exam.title} · ${imported} জনের ফলাফল সংরক্ষণ`, undoable: false });
  return NextResponse.json({ imported, errors }, { status: 200 });
}

export async function PATCH(request: NextRequest) {
  const { user, role, department } = await currentRole();
  const admin = role === "admin" && safePin(request);
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু পরীক্ষার রুটিন পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (!admin && role !== "department_head") return NextResponse.json({ error: "শুধু বিভাগীয় প্রধান ফল প্রকাশ করতে পারবেন" }, { status: 403 });
  if (!user) return NextResponse.json({ error: "লগইন প্রয়োজন" }, { status: 401 });
  const parsed = publishSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "পরীক্ষা বা action সঠিক নয়" }, { status: 400 });
  const exam = await getAccessibleExam(parsed.data.examId, role, department);
  if (!exam) return NextResponse.json({ error: "পরীক্ষা পাওয়া যায়নি বা অনুমতি নেই" }, { status: 404 });

  if (parsed.data.action === "unpublish") {
    await db.collection("exams").updateOne({ _id: exam._id }, { $unset: { resultsPublishedAt: "", resultsPublishedBy: "" } });
    await writeAdminAudit({ actorId: user.id, action: "update", entity: "exam", entityId: parsed.data.examId, summary: `ফলাফল প্রকাশ বাতিল: ${String(exam.title ?? "")}`, before: exam, after: Object.fromEntries(Object.entries(exam).filter(([key]) => key !== "resultsPublishedAt" && key !== "resultsPublishedBy")) });
    return NextResponse.json({ ok: true, publishedAt: null });
  }
  const cohort = cohortFilter(exam);
  if (!cohort) return NextResponse.json({ error: "এই পরীক্ষায় session, program, বর্ষ ও section নির্ধারণ করুন" }, { status: 409 });
  const [studentCount, entryCount, invalidCount] = await Promise.all([
    db.collection("students").countDocuments(cohort),
    db.collection("exam_results").countDocuments({ examId: parsed.data.examId }),
    db.collection("exam_results").countDocuments({ examId: parsed.data.examId, marksObtained: { $gt: Number(exam.totalMarks) } }),
  ]);
  if (!studentCount) return NextResponse.json({ error: "এই পরীক্ষার cohort-এ কোনো শিক্ষার্থী নেই" }, { status: 409 });
  if (entryCount !== studentCount) return NextResponse.json({ error: `সব শিক্ষার্থীর নম্বর পূরণ হয়নি: ${entryCount} / ${studentCount}` }, { status: 409 });
  if (invalidCount) return NextResponse.json({ error: "কিছু নম্বর পূর্ণ নম্বরের বেশি। আগে সংশোধন করুন।" }, { status: 409 });

  const publishedAt = new Date();
  await db.collection("exams").updateOne({ _id: exam._id }, { $set: { resultsPublishedAt: publishedAt, resultsPublishedBy: user.id } });
  await writeAdminAudit({ actorId: user.id, action: "update", entity: "exam", entityId: parsed.data.examId, summary: `ফলাফল প্রকাশ: ${String(exam.title ?? "")}`, before: exam, after: { ...exam, resultsPublishedAt: publishedAt, resultsPublishedBy: user.id } });
  return NextResponse.json({ ok: true, publishedAt: publishedAt.toISOString() });
}
