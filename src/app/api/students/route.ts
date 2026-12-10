import { NextRequest, NextResponse } from "next/server";
import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeDigits, normalizeRegistrationNumber, normalizeStudentRoll } from "@/lib/student-identifiers";

const degreePrograms = ["B.A.", "B.S.S.", "B.Sc.", "B.B.S."];
const studentYears = ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ", "১ম পর্ব", "শেষ বর্ষ"];
const programTypes = ["honours", "degree_pass", "masters"];
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  programType: z.enum(["honours", "degree_pass", "masters"]),
  program: z.string().trim().min(2).max(30),
  subject: z.string().trim().min(2).max(80),
  academicSession: z.string().regex(/^\d{4}-(?:\d{2}|\d{4})$/),
  registrationNumber: z.string().trim().min(4).max(40),
  year: z.enum(["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ", "১ম পর্ব", "শেষ বর্ষ"]),
  section: z.string().trim().min(1).max(30),
  roll: z.string().trim().min(1).max(40),
});

export async function GET(request: NextRequest) {
  const { role, department } = await currentRole();
  if (role !== "admin" && role !== "department_head") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  const queryDepartment = role === "department_head" ? department : request.nextUrl.searchParams.get("department") ?? "";
  if (!queryDepartment) return NextResponse.json({ error: "বিভাগ বাছুন" }, { status: 400 });
  const params = request.nextUrl.searchParams;
  const cursor = params.get("cursor");
  if (cursor && !ObjectId.isValid(cursor)) return NextResponse.json({ error: "পৃষ্ঠা cursor সঠিক নয়" }, { status: 400 });
  const search = (params.get("q") ?? "").trim().slice(0, 100);
  const academicSession = (params.get("academicSession") ?? "").trim();
  const programType = (params.get("programType") ?? "").trim();
  const program = (params.get("program") ?? "").trim();
  const year = (params.get("year") ?? "").trim();
  const section = (params.get("section") ?? "").trim().slice(0, 30);
  if (academicSession && !/^\d{4}-(?:\d{2}|\d{4})$/.test(academicSession)) return NextResponse.json({ error: "Academic session সঠিক নয়" }, { status: 400 });
  if (programType && !programTypes.includes(programType)) return NextResponse.json({ error: "Course filter সঠিক নয়" }, { status: 400 });
  if (year && !studentYears.includes(year)) return NextResponse.json({ error: "বর্ষের filter সঠিক নয়" }, { status: 400 });
  const filter: Document = {
    department: queryDepartment,
    ...(academicSession ? { academicSession } : {}),
    ...(programType ? { programType } : {}),
    ...(program ? { program } : {}),
    ...(year ? { year } : {}),
    ...(section ? { section } : {}),
  };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const escapedId = search.toUpperCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { nameSearch: { $regex: `^${escaped.toLocaleLowerCase()}` } },
      { registrationSearch: { $regex: `^${escapedId}` } },
      { rollSearch: { $regex: `^${escaped.toLocaleLowerCase()}` } },
    ];
  }
  const pageFilter: Document = { ...filter, ...(cursor ? { _id: { $lt: new ObjectId(cursor) } } : {}) };
  const [rows, totalCount] = await Promise.all([
    db.collection("students").find(pageFilter).sort({ _id: -1 }).limit(51).toArray(),
    db.collection("students").countDocuments(filter),
  ]);
  const hasMore = rows.length > 50;
  const page = rows.slice(0, 50);
  return NextResponse.json({ students: page.map((row) => ({ id: row._id.toString(), name: row.name, department: row.department, batch: row.batch, roll: row.roll, programType: row.programType, program: row.program, subject: row.subject, year: row.year, academicSession: row.academicSession, section: row.section ?? "", registrationNumber: row.registrationNumber, isDemo: !!row.isDemo })), nextCursor: hasMore ? page.at(-1)?._id.toString() : null, totalCount });
}

export async function POST(request: NextRequest) {
  const { role, department } = await currentRole();
  if (role !== "department_head") return NextResponse.json({ error: "শুধু বিভাগীয় প্রধান নিজের বিভাগের শিক্ষার্থী যোগ করতে পারবেন" }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const candidate = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const parsed = schema.safeParse({
    ...candidate,
    academicSession: typeof candidate.academicSession === "string" ? normalizeDigits(candidate.academicSession) : candidate.academicSession,
    roll: typeof candidate.roll === "string" ? normalizeDigits(candidate.roll.trim()) : candidate.roll,
    registrationNumber: typeof candidate.registrationNumber === "string" ? normalizeRegistrationNumber(candidate.registrationNumber) : candidate.registrationNumber,
  });
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "শিক্ষার্থীর তথ্য ভুল" }, { status: 400 });
  const targetDepartment = department;
  if (!targetDepartment) return NextResponse.json({ error: "বিভাগীয় account-এর বিভাগ পাওয়া যায়নি" }, { status: 400 });
  const { programType, program, subject, year } = parsed.data;
  const validProgram = programType === "honours"
    ? program === "Honours" && subject === department && ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ"].includes(year)
    : programType === "degree_pass"
      ? degreePrograms.includes(program) && program === subject && ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ"].includes(year)
      : program === "Masters" && subject === department && ["১ম পর্ব", "শেষ বর্ষ"].includes(year);
  if (!validProgram) return NextResponse.json({ error: "কোর্স, বিষয় বা বর্ষের নির্বাচন মিলছে না" }, { status: 400 });
  if ((programType === "honours" || programType === "masters") && subject !== targetDepartment) return NextResponse.json({ error: "বিভাগীয় প্রধান শুধু নিজের বিভাগের শিক্ষার্থী যোগ করতে পারবেন" }, { status: 403 });

  const academicSession = normalizeDigits(parsed.data.academicSession.trim());
  const registrationNumber = normalizeRegistrationNumber(parsed.data.registrationNumber);
  const roll = normalizeDigits(parsed.data.roll.trim());
  const existingRegistration = await db.collection("students").findOne({ registrationSearch: registrationNumber, academicSession });
  if (existingRegistration) return NextResponse.json({ error: "এই registration number ও session আগে থেকেই যুক্ত" }, { status: 409 });

  const batchPrefix = programType === "honours" ? "অনার্স" : programType === "degree_pass" ? "ডিগ্রি" : "মাস্টার্স";
  const batch = `${batchPrefix} ${year}`;
  const now = new Date();
  try {
    await db.collection("students").insertOne({
    name: parsed.data.name,
    email: "",
    department: targetDepartment,
    batch,
    roll,
    programType,
    program,
    subject,
    year,
    academicSession,
    section: parsed.data.section,
    registrationNumber,
    nameSearch: parsed.data.name.trim().toLocaleLowerCase(),
    registrationSearch: registrationNumber,
    rollSearch: normalizeStudentRoll(roll),
    createdAt: now,
    updatedAt: now,
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json({ error: "এই registration number ও session আগে থেকেই যুক্ত" }, { status: 409 });
    }
    throw error;
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { role, department } = await currentRole();
  if (role !== "department_head" || !department) return NextResponse.json({ error: "শুধু নিজের বিভাগের বিভাগীয় প্রধান শিক্ষার্থী সম্পাদনা করতে পারবেন" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || !ObjectId.isValid(body.id ?? "")) return NextResponse.json({ error: "শিক্ষার্থীর পরিচয় সঠিক নয়" }, { status: 400 });
  const candidate = body.data && typeof body.data === "object" ? body.data as Record<string, unknown> : {};
  const parsed = schema.safeParse({
    ...candidate,
    academicSession: typeof candidate.academicSession === "string" ? normalizeDigits(candidate.academicSession) : candidate.academicSession,
    roll: typeof candidate.roll === "string" ? normalizeDigits(candidate.roll.trim()) : candidate.roll,
    registrationNumber: typeof candidate.registrationNumber === "string" ? normalizeRegistrationNumber(candidate.registrationNumber) : candidate.registrationNumber,
  });
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "শিক্ষার্থীর তথ্য ভুল" }, { status: 400 });
  const { programType, program, subject, year } = parsed.data;
  const validProgram = programType === "honours"
    ? program === "Honours" && subject === department && ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ"].includes(year)
    : programType === "degree_pass"
      ? degreePrograms.includes(program) && program === subject && ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ"].includes(year)
      : program === "Masters" && subject === department && ["১ম পর্ব", "শেষ বর্ষ"].includes(year);
  if (!validProgram) return NextResponse.json({ error: "কোর্স, বিষয় বা বর্ষের নির্বাচন মিলছে না" }, { status: 400 });
  if ((programType === "honours" || programType === "masters") && subject !== department) return NextResponse.json({ error: "নিজ বিভাগের বিষয় ছাড়া অন্য profile সম্পাদনা করা যাবে না" }, { status: 403 });

  const id = new ObjectId(body.id);
  const previous = await db.collection("students").findOne({ _id: id, department });
  if (!previous) return NextResponse.json({ error: "নিজ বিভাগের শিক্ষার্থী profile পাওয়া যায়নি" }, { status: 404 });
  const academicSession = normalizeDigits(parsed.data.academicSession.trim());
  const registrationNumber = normalizeRegistrationNumber(parsed.data.registrationNumber);
  const duplicate = await db.collection("students").findOne({ _id: { $ne: id }, academicSession, $or: [{ registrationSearch: registrationNumber }, { registrationNumber }] }, { projection: { _id: 1 } });
  if (duplicate) return NextResponse.json({ error: "এই registration number ও session অন্য শিক্ষার্থীর profile-এ আছে" }, { status: 409 });
  const roll = normalizeDigits(parsed.data.roll.trim());
  const batchPrefix = programType === "honours" ? "অনার্স" : programType === "degree_pass" ? "ডিগ্রি" : "মাস্টার্স";
  const updated = {
    name: parsed.data.name.trim(), department, programType, program, subject, year,
    academicSession, registrationNumber, registrationSearch: registrationNumber,
    roll, rollSearch: normalizeStudentRoll(roll), section: parsed.data.section.trim(),
    batch: `${batchPrefix} ${year}`, nameSearch: parsed.data.name.trim().toLocaleLowerCase(), updatedAt: new Date(),
  };
  await db.collection("students").updateOne({ _id: id, department }, { $set: updated });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const { role, department } = await currentRole();
  if (role !== "department_head" || !department) return NextResponse.json({ error: "শুধু নিজের বিভাগের বিভাগীয় প্রধান শিক্ষার্থী মুছতে পারবেন" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || !ObjectId.isValid(body.id ?? "")) return NextResponse.json({ error: "শিক্ষার্থীর পরিচয় সঠিক নয়" }, { status: 400 });
  const id = String(body.id);
  const student = await db.collection("students").findOne({ _id: new ObjectId(id), department }, { projection: { userId: 1 } });
  if (!student) return NextResponse.json({ error: "নিজ বিভাগের শিক্ষার্থী profile পাওয়া যায়নি" }, { status: 404 });
  if (student.userId) return NextResponse.json({ error: "এই profile-এর সঙ্গে account যুক্ত আছে; ভুল করে access মুছে যাওয়া ঠেকাতে এটি সরানো যাচ্ছে না" }, { status: 409 });
  const related = await Promise.all([
    db.collection("exam_results").findOne({ studentId: id }, { projection: { _id: 1 } }),
    db.collection("submissions").findOne({ studentId: id }, { projection: { _id: 1 } }),
    db.collection("student_complaints").findOne({ studentId: id }, { projection: { _id: 1 } }),
  ]);
  if (related.some(Boolean)) return NextResponse.json({ error: "এই শিক্ষার্থীর ফলাফল, জমা বা অভিযোগের তথ্য আছে; ইতিহাস অক্ষত রাখতে profile মুছতে পারবেন না" }, { status: 409 });
  await db.collection("students").deleteOne({ _id: new ObjectId(id), department });
  return NextResponse.json({ ok: true });
}
