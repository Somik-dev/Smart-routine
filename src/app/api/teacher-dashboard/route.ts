import { NextRequest, NextResponse } from "next/server";
import { ObjectId, type Document } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";

const statusSchema = z.object({
  kind: z.literal("class-status"),
  classId: z.string().refine(ObjectId.isValid),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  action: z.enum(["start", "finish", "cancel", "room-change"]),
  room: z.string().trim().max(100).optional().default(""),
  reason: z.string().trim().max(400).optional().default(""),
});
const leaveSchema = z.object({ kind: z.literal("leave"), leaveFrom: z.string().trim().optional().default(""), leaveTo: z.string().trim().optional().default(""), leaveReason: z.string().trim().max(400).optional().default("") });

function bdDate() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function bdMinute(now: Date) {
  const value = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function serialize(doc: Document) {
  const { _id, ...fields } = doc;
  return { ...fields, id: String(_id) };
}

export async function GET() {
  const { user, role, department } = await currentRole();
  if (role !== "admin" && role !== "department_head" && role !== "teacher") return NextResponse.json({ error: "অনুমতি প্রয়োজন" }, { status: 403 });
  const teacher = role === "teacher" && user ? await db.collection("teachers").findOne({ userId: user.id }, { projection: { _id: 1 } }) : null;
  if (role === "teacher" && !teacher) return NextResponse.json({ error: "শিক্ষক profile পাওয়া যায়নি" }, { status: 404 });
  const scope: Document = role === "teacher" ? { teacherId: teacher!._id.toString() } : role === "department_head" ? { department } : {};
  const [sessions, alerts, activeSessions] = await Promise.all([
    db.collection("teacher_class_sessions").find({ ...scope, date: bdDate() }).sort({ updatedAt: -1 }).limit(300).toArray(),
    db.collection("teacher_alerts").find(scope).sort({ createdAt: -1 }).limit(20).toArray(),
    db.collection("teacher_class_sessions").find({ ...scope, date: bdDate(), status: "in_progress" }).sort({ startedAt: 1 }).limit(300).toArray(),
  ]);
  const activeClassIds = [...new Set(activeSessions.map((item) => String(item.classId ?? "")).filter(ObjectId.isValid))].map((id) => new ObjectId(id));
  const activeClassRows = activeClassIds.length ? await db.collection("classes").find({ _id: { $in: activeClassIds } }, { projection: { _id: 1, title: 1, teacherId: 1, room: 1, start: 1, end: 1 } }).toArray() : [];
  const activeTeacherIds = [...new Set(activeClassRows.map((item) => String(item.teacherId ?? "")).filter(ObjectId.isValid))].map((id) => new ObjectId(id));
  const activeTeachers = activeTeacherIds.length ? await db.collection("teachers").find({ _id: { $in: activeTeacherIds } }, { projection: { _id: 1, name: 1 } }).toArray() : [];
  const teacherNames = new Map(activeTeachers.map((item) => [item._id.toString(), String(item.name ?? "শিক্ষক")]));
  const classesById = new Map(activeClassRows.map((item) => [item._id.toString(), item]));
  const liveClasses = activeSessions.flatMap((session) => {
    const entry = classesById.get(String(session.classId ?? ""));
    if (!entry) return [];
    return [{ id: String(session.classId), title: String(entry.title ?? "ক্লাস"), teacherName: teacherNames.get(String(entry.teacherId ?? "")) ?? "শিক্ষক", room: String(session.roomOverride || entry.room || "—"), start: String(entry.start ?? ""), end: String(entry.end ?? ""), startedAt: session.startedAt instanceof Date ? session.startedAt.toISOString() : undefined }];
  });
  return NextResponse.json({ classSessions: sessions.map(serialize), alerts: alerts.map(serialize), liveClasses }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const { user, role, department } = await currentRole();
  if (!user || (role !== "teacher" && role !== "department_head")) return NextResponse.json({ error: "শিক্ষক বা বিভাগীয় প্রধানের অনুমতি প্রয়োজন" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "তথ্য সঠিক নয়" }, { status: 400 });
  const actorTeacher = role === "teacher" ? await db.collection("teachers").findOne({ userId: user.id }, { projection: { _id: 1 } }) : null;
  if (role === "teacher" && !actorTeacher) return NextResponse.json({ error: "শিক্ষক profile পাওয়া যায়নি" }, { status: 404 });

  if (body.kind === "leave") {
    if (role !== "teacher") return NextResponse.json({ error: "শুধু শিক্ষক নিজের ছুটির তথ্য বদলাতে পারবেন" }, { status: 403 });
    const parsed = leaveSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    const { leaveFrom, leaveTo, leaveReason } = parsed.data;
    const clearing = !leaveFrom && !leaveTo && !leaveReason;
    if (!clearing && (!/^\d{4}-\d{2}-\d{2}$/.test(leaveFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(leaveTo) || leaveFrom > leaveTo)) return NextResponse.json({ error: "ছুটির শুরু ও শেষের তারিখ সঠিকভাবে দিন" }, { status: 400 });
    await db.collection("teachers").updateOne({ _id: actorTeacher!._id, userId: user.id }, clearing
      ? { $unset: { leaveFrom: "", leaveTo: "", leaveReason: "" }, $set: { updatedAt: new Date() } }
      : { $set: { leaveFrom, leaveTo, leaveReason, updatedAt: new Date() } });
    return NextResponse.json({ ok: true });
  }

  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const { classId, date, action, room, reason } = parsed.data;
  const headProfile = role === "department_head" ? await db.collection("department_heads").findOne({ userId: user.id }, { projection: { teacherId: 1, department: 1 } }) : null;
  if (role === "department_head" && (!headProfile?.teacherId || !department || headProfile.department !== department)) return NextResponse.json({ error: "আপনার বিভাগীয় প্রধান profile-এর সঙ্গে শিক্ষক profile যুক্ত নেই" }, { status: 403 });
  if (role === "department_head" && action !== "start" && action !== "finish") return NextResponse.json({ error: "বিভাগীয় প্রধান নিজের ক্লাস শুরু বা শেষ করে নিজের উপস্থিতি দিতে পারবেন" }, { status: 403 });
  if (date !== bdDate()) return NextResponse.json({ error: "শুধু আজকের ক্লাসের অবস্থা আপডেট করা যাবে" }, { status: 400 });
  const entry = await db.collection("classes").findOne({ _id: new ObjectId(classId) });
  if (!entry) return NextResponse.json({ error: "ক্লাসটি পাওয়া যায়নি" }, { status: 404 });
  if (!ObjectId.isValid(String(entry.teacherId ?? ""))) return NextResponse.json({ error: "ক্লাসটির শিক্ষক profile পাওয়া যায়নি" }, { status: 404 });
  const classTeacher = await db.collection("teachers").findOne({ _id: new ObjectId(entry.teacherId) }, { projection: { _id: 1, userId: 1, department: 1 } });
  if (!classTeacher || role === "teacher" && classTeacher.userId !== user.id || role === "department_head" && (String(headProfile?.teacherId) !== classTeacher._id.toString() || classTeacher.department !== department)) return NextResponse.json({ error: "শুধু নিজের রুটিনের ক্লাসের অবস্থা বদলাতে পারবেন" }, { status: 403 });
  const teacherId = classTeacher._id.toString();
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", weekday: "short" }).format(new Date());
  const dayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday);
  if (entry.day !== dayIndex) return NextResponse.json({ error: "এই ক্লাসটি আজকের রুটিনে নেই" }, { status: 400 });
  if ((action === "cancel" || action === "room-change") && reason.length < 3) return NextResponse.json({ error: "কারণটি কমপক্ষে ৩ অক্ষরে লিখুন" }, { status: 400 });
  if (action === "room-change" && !room) return NextResponse.json({ error: "নতুন কক্ষের নাম দিন" }, { status: 400 });

  const collection = db.collection("teacher_class_sessions");
  const key = { teacherId, classId, date };
  const old = await collection.findOne(key);
  const now = new Date();
  const currentMinute = bdMinute(now);
  const startMinute = Number(entry.start.slice(0, 2)) * 60 + Number(entry.start.slice(3, 5));
  const endMinute = Number(entry.end.slice(0, 2)) * 60 + Number(entry.end.slice(3, 5));
  if (old?.status === "cancelled" || old?.status === "completed") return NextResponse.json({ error: old.status === "cancelled" ? "বাতিল বা শেষ করা ক্লাসের অবস্থা আর বদলানো যাবে না" : "শেষ করা ক্লাসের অবস্থা আর বদলানো যাবে না" }, { status: 409 });
  if (action === "start") {
    if (old?.status === "in_progress") return NextResponse.json({ error: "ক্লাস ইতিমধ্যে শুরু হয়েছে" }, { status: 409 });
    if (currentMinute < startMinute) return NextResponse.json({ error: `ক্লাসের নির্ধারিত সময় ${entry.start}-এ শুরু হবে` }, { status: 409 });
    if (currentMinute >= endMinute) return NextResponse.json({ error: "ক্লাসের নির্ধারিত সময় পেরিয়েছে; এখন আর শুরু করা যাবে না" }, { status: 409 });
  }
  if (action === "finish" && old?.status !== "in_progress") return NextResponse.json({ error: "শেষ করার আগে ক্লাসটি শুরু হিসেবে চিহ্নিত করুন" }, { status: 409 });
  if ((action === "cancel" || action === "room-change") && currentMinute >= endMinute) return NextResponse.json({ error: "ক্লাসের নির্ধারিত সময় পেরিয়েছে; এখন পরিবর্তন করা যাবে না" }, { status: 409 });
  const set: Document = { updatedAt: now };
  if (action === "start") { set.status = "in_progress"; set.startedAt = now; }
  if (action === "finish") { set.status = "completed"; set.completedAt = now; }
  if (action === "cancel") { set.status = "cancelled"; set.reason = reason; }
  if (action === "room-change") { set.roomOverride = room; set.reason = reason; }
  await collection.updateOne(key, { $set: { ...set, teacherId, department: String(classTeacher.department ?? ""), classId, date }, $setOnInsert: { createdAt: now, ...(action === "room-change" ? { status: "scheduled" } : {}) } }, { upsert: true });

  const departmentName = String(classTeacher.department ?? "");
  const presenceIdentity = { $or: [{ teacherId, date }, ...(classTeacher.userId ? [{ userId: classTeacher.userId, date }] : [])] };
  const currentRoom = action === "room-change" ? room : old?.roomOverride || entry.room;
  if (action === "start") {
    await db.collection("teacher_presence").updateOne(presenceIdentity, {
      $set: { teacherId, department: departmentName, date, present: true, classId, classTitle: String(entry.title ?? "ক্লাস"), classStart: String(entry.start ?? ""), classEnd: String(entry.end ?? ""), room: currentRoom, classStatus: "in_progress", checkedInAt: now, updatedAt: now, markedBy: user.id, markedByRole: role, source: "routine" },
      $setOnInsert: { createdAt: now },
      $unset: { userId: "" },
    }, { upsert: true });
  } else if (action === "finish") {
    await db.collection("teacher_presence").updateOne({ teacherId, date, classId }, { $set: { classStatus: "completed", classEndedAt: now, updatedAt: now, markedBy: user.id, markedByRole: role } });
  } else if (action === "cancel" && old?.status === "in_progress") {
    await db.collection("teacher_presence").updateOne({ teacherId, date, classId }, { $set: { classStatus: "cancelled", updatedAt: now, markedBy: user.id, markedByRole: role } });
  } else if (action === "room-change" && old?.status === "in_progress") {
    await db.collection("teacher_presence").updateOne({ teacherId, date, classId }, { $set: { room, updatedAt: now, markedBy: user.id, markedByRole: role } });
  }

  if (action === "cancel" || action === "room-change") {
    const verb = action === "cancel" ? "ক্লাস বাতিল" : `কক্ষ ${entry.room} থেকে ${room}-এ পরিবর্তন`;
    await db.collection("teacher_alerts").insertOne({ teacherId, department: String(classTeacher.department ?? ""), title: `${entry.title}: ${verb}`, body: reason, createdAt: now, classId, date });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
