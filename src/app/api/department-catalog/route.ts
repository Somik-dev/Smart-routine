import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeDigits } from "@/lib/student-identifiers";

const programTypes = ["honours", "degree_pass", "masters"] as const;
const programOptions = {
  honours: ["Honours"],
  degree_pass: ["B.A.", "B.S.S.", "B.Sc.", "B.B.S."],
  masters: ["Masters"],
} as const;
const levelByType = { honours: "অনার্স", degree_pass: "ডিগ্রি", masters: "মাস্টার্স" } as const;
const sessionSchema = z.string().trim().regex(/^\d{4}-(?:\d{2}|\d{4})$/, "সেশন 2025-26 আকারে লিখুন");
const yearsByType = {
  honours: ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ"],
  degree_pass: ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ"],
  masters: ["১ম পর্ব", "শেষ বর্ষ"],
} as const;
const courseSchema = z.object({ name: z.string().trim().min(2).max(120), courseCode: z.string().trim().max(30).optional().default(""), programType: z.enum(programTypes), program: z.string().trim().min(2).max(30), year: z.string().trim().min(1).max(40) });
function validCourse(value: z.infer<typeof courseSchema>) {
  return (programOptions[value.programType] as readonly string[]).includes(value.program) && (yearsByType[value.programType] as readonly string[]).includes(value.year);
}

async function requireDepartmentHead() {
  const role = await currentRole();
  if (role.role !== "department_head" || !role.department || !role.user) return null;
  return role;
}

export async function GET() {
  const role = await requireDepartmentHead();
  if (!role) return NextResponse.json({ error: "বিভাগীয় প্রধানের অনুমতি প্রয়োজন" }, { status: 403 });
  const [courses, sessions] = await Promise.all([
    db.collection("department_courses").find({ department: role.department }).sort({ programType: 1, program: 1 }).toArray(),
    db.collection("academic_sessions").find({ department: role.department }).sort({ session: -1 }).toArray(),
  ]);
  return NextResponse.json({
    courses: courses.map(({ _id, department: _department, ...course }) => ({ ...course, id: _id.toString() })),
    sessions: sessions.map(({ _id, department: _department, ...record }) => ({ ...record, id: _id.toString() })),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const role = await requireDepartmentHead();
  if (!role) return NextResponse.json({ error: "বিভাগীয় প্রধানের অনুমতি প্রয়োজন" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || (body.kind !== "course" && body.kind !== "session")) return NextResponse.json({ error: "তথ্যের ধরন সঠিক নয়" }, { status: 400 });
  const now = new Date();
  if (body.kind === "course") {
    const parsed = courseSchema.safeParse(body.data);
    if (!parsed.success) return NextResponse.json({ error: "কোর্সের তথ্য যাচাই করুন" }, { status: 400 });
    const { name, courseCode, programType, program, year } = parsed.data;
    if (!validCourse(parsed.data)) return NextResponse.json({ error: "প্রোগ্রাম বা বর্ষের নির্বাচন মিলছে না" }, { status: 400 });
    const collection = db.collection("department_courses");
    const duplicate = await collection.findOne({ department: role.department, programType, program, year, name });
    if (duplicate) return NextResponse.json({ error: "এই কোর্সটি আগে থেকেই আছে" }, { status: 409 });
    const level = levelByType[programType];
    const result = await collection.insertOne({ department: role.department, programType, program, level, year, name, courseCode, createdAt: now, updatedAt: now });
    return NextResponse.json({ id: result.insertedId.toString(), programType, program, level, year, name, courseCode }, { status: 201 });
  }
  const parsed = sessionSchema.safeParse(normalizeDigits(String(body.data?.session ?? "").trim()));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "সেশনের ফরম্যাট সঠিক নয়" }, { status: 400 });
  const collection = db.collection("academic_sessions");
  const session = parsed.data;
  const duplicate = await collection.findOne({ department: role.department, session });
  if (duplicate) return NextResponse.json({ error: "এই Academic Session আগে থেকেই আছে" }, { status: 409 });
  const result = await collection.insertOne({ department: role.department, session, createdAt: now, updatedAt: now });
  return NextResponse.json({ id: result.insertedId.toString(), session }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const role = await requireDepartmentHead();
  if (!role) return NextResponse.json({ error: "বিভাগীয় প্রধানের অনুমতি প্রয়োজন" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || !ObjectId.isValid(body.id ?? "") || (body.kind !== "course" && body.kind !== "session")) return NextResponse.json({ error: "তথ্যের পরিচয় সঠিক নয়" }, { status: 400 });
  const id = new ObjectId(body.id);
  if (body.kind === "course") {
    const parsed = courseSchema.safeParse(body.data);
    if (!parsed.success) return NextResponse.json({ error: "কোর্সের তথ্য যাচাই করুন" }, { status: 400 });
    const { name, courseCode, programType, program, year } = parsed.data;
    if (!validCourse(parsed.data)) return NextResponse.json({ error: "প্রোগ্রাম বা বর্ষের নির্বাচন মিলছে না" }, { status: 400 });
    const collection = db.collection("department_courses");
    const old = await collection.findOne({ _id: id, department: role.department });
    if (!old) return NextResponse.json({ error: "কোর্সটি পাওয়া যায়নি" }, { status: 404 });
    if (await collection.findOne({ _id: { $ne: id }, department: role.department, programType, program, year, name })) return NextResponse.json({ error: "এই কোর্সটি আগে থেকেই আছে" }, { status: 409 });
    if (await db.collection("classes").findOne({ courseId: id.toString() }) || await db.collection("exams").findOne({ courseId: id.toString() })) return NextResponse.json({ error: "এই কোর্সটি রুটিন বা পরীক্ষায় ব্যবহৃত হচ্ছে; সংযুক্ত তথ্য বদলানোর আগে record সম্পাদনা করুন" }, { status: 409 });
    const level = levelByType[programType];
    await collection.updateOne({ _id: id, department: role.department }, { $set: { programType, program, level, year, name, courseCode, updatedAt: new Date() } });
    return NextResponse.json({ id: id.toString(), programType, program, level, year, name, courseCode });
  }
  const parsed = sessionSchema.safeParse(normalizeDigits(String(body.data?.session ?? "").trim()));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "সেশনের ফরম্যাট সঠিক নয়" }, { status: 400 });
  const collection = db.collection("academic_sessions");
  const old = await collection.findOne({ _id: id, department: role.department });
  if (!old) return NextResponse.json({ error: "Academic Session পাওয়া যায়নি" }, { status: 404 });
  if (await collection.findOne({ _id: { $ne: id }, department: role.department, session: parsed.data })) return NextResponse.json({ error: "এই Academic Session আগে থেকেই আছে" }, { status: 409 });
  const users = await Promise.all([
    db.collection("classes").countDocuments({ academicSession: old.session, teacherId: { $in: await departmentTeacherIds(role.department) } }),
    db.collection("exams").countDocuments({ department: role.department, academicSession: old.session }),
    db.collection("students").countDocuments({ department: role.department, academicSession: old.session }),
  ]);
  if (users.some(Boolean)) return NextResponse.json({ error: "এই সেশন ক্লাস, পরীক্ষা বা শিক্ষার্থী profile-এ ব্যবহৃত হচ্ছে; ব্যবহৃত সেশন সম্পাদনা করা যাবে না" }, { status: 409 });
  await collection.updateOne({ _id: id, department: role.department }, { $set: { session: parsed.data, updatedAt: new Date() } });
  return NextResponse.json({ id: id.toString(), session: parsed.data });
}

export async function DELETE(request: NextRequest) {
  const role = await requireDepartmentHead();
  if (!role) return NextResponse.json({ error: "বিভাগীয় প্রধানের অনুমতি প্রয়োজন" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || !ObjectId.isValid(body.id ?? "") || (body.kind !== "course" && body.kind !== "session")) return NextResponse.json({ error: "তথ্যের পরিচয় সঠিক নয়" }, { status: 400 });
  const id = new ObjectId(body.id);
  if (body.kind === "course") {
    const collection = db.collection("department_courses");
    const course = await collection.findOne({ _id: id, department: role.department });
    if (!course) return NextResponse.json({ error: "কোর্সটি পাওয়া যায়নি" }, { status: 404 });
    const [classes, exams] = await Promise.all([
      db.collection("classes").countDocuments({ courseId: id.toString(), teacherId: { $in: await departmentTeacherIds(role.department) } }),
      db.collection("exams").countDocuments({ department: role.department, courseId: id.toString() }),
    ]);
    if (classes || exams) return NextResponse.json({ error: "এই কোর্স রুটিন বা পরীক্ষায় ব্যবহৃত হচ্ছে; আগে সংশ্লিষ্ট record মুছুন বা অন্য Course বাছুন" }, { status: 409 });
    await collection.deleteOne({ _id: id, department: role.department });
    return NextResponse.json({ ok: true });
  }
  const collection = db.collection("academic_sessions");
  const session = await collection.findOne({ _id: id, department: role.department });
  if (!session) return NextResponse.json({ error: "Academic Session পাওয়া যায়নি" }, { status: 404 });
  const ids = await departmentTeacherIds(role.department);
  const [classes, exams, students] = await Promise.all([
    db.collection("classes").countDocuments({ academicSession: session.session, teacherId: { $in: ids } }),
    db.collection("exams").countDocuments({ department: role.department, academicSession: session.session }),
    db.collection("students").countDocuments({ department: role.department, academicSession: session.session }),
  ]);
  if (classes || exams || students) return NextResponse.json({ error: "এই সেশন ক্লাস, পরীক্ষা বা শিক্ষার্থী profile-এ ব্যবহৃত হচ্ছে; আগে সেগুলোর তথ্য পরিবর্তন করুন" }, { status: 409 });
  await collection.deleteOne({ _id: id, department: role.department });
  return NextResponse.json({ ok: true });
}

async function departmentTeacherIds(department: string) {
  const teachers = await db.collection("teachers").find({ department }, { projection: { _id: 1 } }).toArray();
  return teachers.map((teacher) => teacher._id.toString());
}
