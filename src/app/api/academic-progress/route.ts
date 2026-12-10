import { NextRequest, NextResponse } from "next/server";
import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { validAdminEditPin } from "@/lib/admin-pin";
import { writeAdminAudit } from "@/lib/admin-audit";

const createSchema = z.object({ classId: z.string().min(1), topic: z.string().trim().min(2).max(240) });
const updateSchema = z.object({ id: z.string().min(1), status: z.enum(["planned", "in_progress", "completed"]) });
const deleteSchema = z.object({ id: z.string().min(1) });

function pinIsValid(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}

function serialize(record: Document) {
  const { _id, ...fields } = record;
  return { ...fields, id: String(_id) };
}

function keyPart(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function courseKey(department: string, teacherId: string, entry: Document) {
  return [department, teacherId, entry.title, entry.level, entry.batch, entry.academicSession, entry.year, entry.section].map(keyPart).join("|");
}

function adminPinRequired(role: string, request: NextRequest) {
  return role !== "admin" || pinIsValid(request);
}

export async function GET() {
  const { user, role, department } = await currentRole();
  if (role !== "admin" && role !== "department_head" && role !== "teacher") return NextResponse.json({ error: "লগইন ও অনুমতি প্রয়োজন" }, { status: 403 });
  const teacher = role === "teacher" && user ? await db.collection("teachers").findOne({ userId: user.id }, { projection: { _id: 1 } }) : null;
  if (role === "teacher" && !teacher) return NextResponse.json({ error: "শিক্ষক profile পাওয়া যায়নি" }, { status: 404 });
  const filter = role === "department_head" ? { department } : role === "teacher" ? { teacherId: teacher!._id.toString() } : {};
  const records = await db.collection("academic_progress").find(filter).sort({ course: 1, teacherName: 1, topic: 1 }).toArray();
  return NextResponse.json(records.map(serialize));
}

export async function POST(request: NextRequest) {
  const { user, role, department } = await currentRole();
  if (role !== "admin" && role !== "department_head" && role !== "teacher") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  if (role === "admin") return NextResponse.json({ error: "Admin শুধু অন্য একাডেমিক তথ্য পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (!adminPinRequired(role, request)) return NextResponse.json({ error: "সম্পাদনার PIN ভুল" }, { status: 403 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !ObjectId.isValid(parsed.data?.classId ?? "")) return NextResponse.json({ error: "কোর্স বা topic-এর তথ্য সঠিক নয়" }, { status: 400 });

  const entry = await db.collection("classes").findOne({ _id: new ObjectId(parsed.data.classId) });
  if (!entry || !ObjectId.isValid(String(entry.teacherId ?? ""))) return NextResponse.json({ error: "রুটিনের কোর্সটি পাওয়া যায়নি" }, { status: 404 });
  const teacher = await db.collection("teachers").findOne({ _id: new ObjectId(String(entry.teacherId)) });
  if (!teacher || !String(teacher.department ?? "")) return NextResponse.json({ error: "কোর্সের শিক্ষক বা বিভাগ পাওয়া যায়নি" }, { status: 404 });
  if (role === "department_head" && teacher.department !== department) return NextResponse.json({ error: "শুধু নিজের বিভাগের course-এ topic যোগ করা যাবে" }, { status: 403 });
  if (role === "teacher" && teacher.userId !== user?.id) return NextResponse.json({ error: "শুধু নিজের course-এ topic যোগ করা যাবে" }, { status: 403 });

  const key = courseKey(String(teacher.department), String(entry.teacherId), entry);
  const topicKey = parsed.data.topic.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const duplicate = await db.collection("academic_progress").findOne({ courseKey: key, topicKey });
  if (duplicate) return NextResponse.json({ error: "এই course-এ topic-টি আগে যোগ করা হয়েছে" }, { status: 409 });

  const now = new Date();
  const document = {
    courseKey: key,
    topicKey,
    department: String(teacher.department),
    teacherId: String(entry.teacherId),
    teacherName: String(teacher.name),
    course: String(entry.title),
    level: String(entry.level),
    batch: String(entry.batch),
    academicSession: String(entry.academicSession ?? ""),
    year: String(entry.year ?? ""),
    section: String(entry.section ?? ""),
    topic: parsed.data.topic.trim().replace(/\s+/g, " "),
    status: "planned",
    completedAt: null,
    createdBy: user?.id ?? "",
    createdAt: now,
    updatedAt: now,
  };
  const result = await db.collection("academic_progress").insertOne(document);
  await writeAdminAudit({ actorId: user!.id, action: "create", entity: "academic_topic", entityId: result.insertedId.toString(), summary: `Syllabus topic যোগ: ${document.topic}`, after: { _id: result.insertedId, ...document } });
  return NextResponse.json({ id: result.insertedId.toString() }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { user, role, department } = await currentRole();
  if (role !== "admin" && role !== "department_head" && role !== "teacher") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  if (role === "admin") return NextResponse.json({ error: "Admin শুধু অন্য একাডেমিক তথ্য পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (!adminPinRequired(role, request)) return NextResponse.json({ error: "সম্পাদনার PIN ভুল" }, { status: 403 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !ObjectId.isValid(parsed.data?.id ?? "")) return NextResponse.json({ error: "Topic update-এর তথ্য সঠিক নয়" }, { status: 400 });
  const filter: Document = { _id: new ObjectId(parsed.data.id) };
  if (role === "department_head") filter.department = department;
  if (role === "teacher") filter.teacherId = String((await db.collection("teachers").findOne({ userId: user!.id }, { projection: { _id: 1 } }))?._id ?? "none");
  const record = await db.collection("academic_progress").findOne(filter);
  if (!record) return NextResponse.json({ error: "Topic পাওয়া যায়নি বা এই বিভাগের নয়" }, { status: 404 });
  const now = new Date();
  const update: Document = { status: parsed.data.status, updatedAt: now, updatedBy: user?.id ?? "" };
  if (parsed.data.status === "completed") update.completedAt = now;
  await db.collection("academic_progress").updateOne(filter, { $set: update, ...(parsed.data.status === "completed" ? {} : { $unset: { completedAt: "" } }) });
  const after = { ...record, ...update };
  if (parsed.data.status !== "completed") delete after.completedAt;
  await writeAdminAudit({ actorId: user!.id, action: "update", entity: "academic_topic", entityId: parsed.data.id, summary: `Syllabus topic status বদল: ${String(record.topic ?? "")}`, before: record, after });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const { user, role, department } = await currentRole();
  if (role !== "admin" && role !== "department_head" && role !== "teacher") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  if (role === "admin") return NextResponse.json({ error: "Admin শুধু অন্য একাডেমিক তথ্য পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (!adminPinRequired(role, request)) return NextResponse.json({ error: "সম্পাদনার PIN ভুল" }, { status: 403 });
  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !ObjectId.isValid(parsed.data?.id ?? "")) return NextResponse.json({ error: "Topic-এর তথ্য সঠিক নয়" }, { status: 400 });
  const filter: Document = { _id: new ObjectId(parsed.data.id) };
  if (role === "department_head") filter.department = department;
  if (role === "teacher") filter.teacherId = String((await db.collection("teachers").findOne({ userId: user!.id }, { projection: { _id: 1 } }))?._id ?? "none");
  const record = await db.collection("academic_progress").findOne(filter);
  if (!record) return NextResponse.json({ error: "Topic পাওয়া যায়নি বা এই বিভাগের নয়" }, { status: 404 });
  const result = await db.collection("academic_progress").deleteOne(filter);
  if (!result.deletedCount) return NextResponse.json({ error: "Topic পাওয়া যায়নি বা এই বিভাগের নয়" }, { status: 404 });
  await writeAdminAudit({ actorId: user!.id, action: "delete", entity: "academic_topic", entityId: parsed.data.id, summary: `Syllabus topic মুছেছেন: ${String(record.topic ?? "")}`, before: record });
  return NextResponse.json({ ok: true });
}
