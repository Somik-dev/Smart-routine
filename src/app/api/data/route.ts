import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAdminAudit } from "@/lib/admin-audit";
import { validAdminEditPin } from "@/lib/admin-pin";
import { getRegisteredDepartmentName } from "@/lib/departments";
import { ACADEMIC_YEARS, LEVELS, bangladeshNow, clashes, programLevelLabel, type ClassEntry } from "@/lib/models";

const teacherSchema = z.object({
  name: z.string().trim().min(2), designation: z.string().trim().min(2), department: z.string().trim().min(2),
  code: z.string().trim().max(60).optional().default(""),
  batch: z.string().optional(), pds: z.string().optional(),
  district: z.string().trim().max(100).optional().default(""),
  joiningDate: z.string().trim().optional().default(""),
  postingInfo: z.string().trim().max(180).optional().default(""),
  employmentStatus: z.enum(["active", "leave", "newly_joined"]).optional().default("active"),
  leaveFrom: z.string().trim().max(10).optional().default(""),
  leaveTo: z.string().trim().max(10).optional().default(""),
  leaveReason: z.string().trim().max(400).optional().default(""),
  phone: z.string().optional(), imageUrl: z.url().or(z.literal("")).optional().refine((value) => !value || new URL(value).protocol === "https:", "ছবির URL HTTPS হতে হবে"),
  birthDate: z.string().optional(), prlDate: z.string().optional(),
}).refine((value) => {
  const hasFrom = !!value.leaveFrom;
  const hasTo = !!value.leaveTo;
  return hasFrom === hasTo && (!hasFrom || /^\d{4}-\d{2}-\d{2}$/.test(value.leaveFrom) && /^\d{4}-\d{2}-\d{2}$/.test(value.leaveTo) && value.leaveFrom <= value.leaveTo);
}, { message: "ছুটির তারিখের শুরু ও শেষ ঠিকভাবে দিন" });
const classSchema = z.object({
  day: z.number().int().min(0).max(6), start: z.string().regex(/^\d{2}:\d{2}$/), end: z.string().regex(/^\d{2}:\d{2}$/),
  title: z.string().trim().min(2), level: z.enum(LEVELS), batch: z.string().trim().min(1),
  academicSession: z.string().trim().regex(/^\d{4}-(?:\d{2}|\d{4})$/), year: z.enum(ACADEMIC_YEARS), section: z.string().trim().min(1).max(30),
  room: z.string().trim().min(1), teacherId: z.string().min(1), type: z.enum(["theory", "lab", "practical"]),
  courseId: z.string().regex(/^[a-f\d]{24}$/i).optional(), programType: z.enum(["honours", "degree_pass", "masters"]).optional(), program: z.string().trim().max(30).optional(),
}).refine((value) => value.start < value.end, { message: "শেষের সময় শুরুর সময়ের পরে হতে হবে" })
  .refine((value) => value.level !== "একাদশ" && value.level !== "দ্বাদশ" || value.year === value.level, { message: "HSC-এর স্তর ও বর্ষ এক হতে হবে: একাদশ বা দ্বাদশ" });

function conflictMessage(conflict: ClassEntry, next: ClassEntry) {
  const sameTeacher = conflict.teacherId === next.teacherId;
  const sameRoom = conflict.room.trim().toLocaleLowerCase() === next.room.trim().toLocaleLowerCase();
  const conflictSection = String(conflict.section ?? "").trim().toLocaleLowerCase();
  const nextSection = String(next.section ?? "").trim().toLocaleLowerCase();
  const sameSection = conflictSection === nextSection || conflictSection === "সকল" || nextSection === "সকল";
  const sameCohort = conflict.level === next.level && conflict.batch.trim().toLocaleLowerCase() === next.batch.trim().toLocaleLowerCase() && conflict.academicSession === next.academicSession && conflict.year === next.year && sameSection;
  const reason = sameTeacher && sameRoom ? "একই শিক্ষক ও কক্ষ" : sameTeacher ? "একই শিক্ষক" : sameRoom ? "একই কক্ষ" : sameCohort ? "একই ব্যাচ ও সেকশন" : "একই সময়ে";
  return `সংঘর্ষ: ${programLevelLabel(conflict.level)} · ${conflict.title} (${conflict.start}–${conflict.end}, ${conflict.room}) — ${reason} একই সময়ে নির্ধারিত`;
}

function idOf(doc: { _id: ObjectId }) { return { ...doc, id: doc._id.toString(), _id: undefined }; }
function newSetupCode() { const code = randomBytes(8).toString("hex").toUpperCase(); return { code, hash: createHash("sha256").update(code).digest("hex") }; }

export async function GET(request: NextRequest) {
  try {
    const role = await currentRole();
    const view = request.nextUrl.searchParams.get("view") ?? "home";
    const lightweightAdminViews = ["home", "admin", "dashboard", "routine", "exam-routine", "announcements", "student-login", "student-lookup"];
    if (role.role === "guest" || role.role === "pending" || role.role === "admin" && lightweightAdminViews.includes(view)) {
      const today = bangladeshNow().day;
      const [teacherCount, classCount, todayCount, demoCount] = await Promise.all([
        db.collection("teachers").countDocuments({ isDemo: { $ne: true } }),
        db.collection("classes").countDocuments({ isDemo: { $ne: true } }),
        db.collection("classes").countDocuments({ day: today, isDemo: { $ne: true } }),
        db.collection("students").countDocuments({ isDemo: true }),
      ]);
      let todayClasses: Record<string, unknown>[] = [];
      if (role.role === "admin" && view === "dashboard") {
        const rows = await db.collection("classes").find({ day: today, isDemo: { $ne: true } }, { projection: { day: 1, start: 1, end: 1, title: 1, level: 1, batch: 1, academicSession: 1, year: 1, section: 1, room: 1, teacherId: 1, type: 1 } }).sort({ start: 1 }).limit(100).toArray();
        const teacherIds = [...new Set(rows.map((row) => String(row.teacherId ?? "")).filter(ObjectId.isValid))].map((id) => new ObjectId(id));
        const teachers = teacherIds.length ? await db.collection("teachers").find({ _id: { $in: teacherIds }, isDemo: { $ne: true } }, { projection: { name: 1 } }).toArray() : [];
        const teacherNames = new Map(teachers.map((teacher) => [teacher._id.toString(), String(teacher.name ?? "অজানা শিক্ষক")]));
        todayClasses = rows.map((row) => ({ ...row, id: row._id.toString(), _id: undefined, teacherName: teacherNames.get(String(row.teacherId ?? "")) ?? "অজানা শিক্ষক" }));
      }
      return NextResponse.json({ teachers: [], classes: [], ...(role.role === "admin" && view === "dashboard" ? { todayClasses, todayClassesLimit: 100 } : {}), publicStats: { teachers: teacherCount, classes: classCount, today: todayCount, hasDemo: demoCount > 0 }, role: role.role, department: role.department, batch: role.batch, canActivateAdmin: !!role.user && role.role !== "admin" && role.user.email.toLowerCase() === process.env.ADMIN_EMAIL?.trim().toLowerCase(), user: role.user && { name: role.user.name, email: role.user.email } });
    }
    let teacherFilter: Record<string, unknown> = { isDemo: { $ne: true } };
    if (role.role === "department_head") teacherFilter = { department: role.department || "__none__", isDemo: { $ne: true } };
    if (role.role === "teacher" && role.user) teacherFilter = { userId: role.user.id, isDemo: { $ne: true } };
    const teachers = await db.collection("teachers").find(teacherFilter).sort({ name: 1 }).toArray();
    const selectedTeacherIds = teachers.map((teacher) => teacher._id.toString());
    const classFilter = role.role === "admin" ? { isDemo: { $ne: true } } : { teacherId: { $in: selectedTeacherIds }, isDemo: { $ne: true } };
    const entries = await db.collection("classes").find(classFilter).sort({ day: 1, start: 1 }).toArray();
    const [teacherCount, classCount, todayCount, demoCount] = await Promise.all([
      db.collection("teachers").countDocuments({ isDemo: { $ne: true } }),
      db.collection("classes").countDocuments({ isDemo: { $ne: true } }),
      db.collection("classes").countDocuments({ day: bangladeshNow().day, isDemo: { $ne: true } }),
      db.collection("students").countDocuments({ isDemo: true }),
    ]);
    const restricted = role.role === "student" || role.role === "department_head";
    const visibleTeachers = restricted ? teachers.filter((teacher) => !!role.department && teacher.department === role.department) : teachers;
    const teacherIds = new Set(visibleTeachers.map((teacher) => teacher._id.toString()));
    const studentProfile = role.role === "student" && role.user ? await db.collection("students").findOne({ userId: role.user.id }, { projection: { academicSession: 1, year: 1, section: 1 } }) : null;
    const departmentHeadProfile = role.role === "department_head" && role.user ? await db.collection("department_heads").findOne({ userId: role.user.id }, { projection: { teacherId: 1 } }) : null;
    const visibleClasses = restricted ? entries.filter((entry) => {
      if (!teacherIds.has(entry.teacherId)) return false;
      if (role.role !== "student") return true;
      return !!role.batch && entry.batch === role.batch && !!studentProfile &&
        entry.academicSession === studentProfile.academicSession &&
        entry.year === studentProfile.year &&
        entry.section === studentProfile.section;
    }) : entries;
    const publicStats = { teachers: teacherCount, classes: classCount, today: todayCount, hasDemo: demoCount > 0 };
    const safeTeachers = visibleTeachers.map((teacher) => {
      const fields: Record<string, unknown> = { ...teacher };
      delete fields._id; delete fields.userId; delete fields.email; delete fields.activationCodeHash; delete fields.activationExpiresAt;
      return { ...fields, id: teacher._id.toString(), email: teacher.userId ? teacher.email : "", activated: !!teacher.userId };
    });
    return NextResponse.json({ teachers: safeTeachers, classes: visibleClasses.map(idOf), publicStats, role: role.role, department: role.department, batch: role.batch, ...(departmentHeadProfile?.teacherId ? { teacherId: String(departmentHeadProfile.teacherId) } : {}), canActivateAdmin: !!role.user && role.role !== "admin" && role.user.email.toLowerCase() === process.env.ADMIN_EMAIL?.toLowerCase(), user: role.user && { name: role.user.name, email: role.user.email } });
  } catch { return NextResponse.json({ error: "ডেটা লোড করা যায়নি" }, { status: 500 }); }
}

export async function POST(request: NextRequest) {
  const { role, department, user } = await currentRole();
  if (role !== "admin" && role !== "department_head") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  if (role === "admin" && !validPin(request)) return NextResponse.json({ error: "সম্পাদনার PIN ভুল" }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || !["teacher", "class"].includes(body.kind)) return NextResponse.json({ error: "ভুল অনুরোধ" }, { status: 400 });
  if (role === "admin" && body.kind !== "class") return NextResponse.json({ error: "Admin শুধু HSC ক্লাস রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
  if (body.kind === "teacher") {
    if (role !== "admin") return NextResponse.json({ error: "শিক্ষক প্রোফাইল শুধু admin পরিবর্তন করতে পারেন" }, { status: 403 });
    const parsed = teacherSchema.safeParse(body.data);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    const departmentName = await getRegisteredDepartmentName(parsed.data.department);
    if (!departmentName) return NextResponse.json({ error: "বিভাগের তালিকা থেকে একটি বিভাগ বাছুন" }, { status: 400 });
    parsed.data.department = departmentName;
    const { code, hash } = newSetupCode();
    const now = new Date();
    const result = await db.collection("teachers").insertOne({ ...parsed.data, email: "", activationCodeHash: hash, activationExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), createdAt: now, updatedAt: now });
    await writeAdminAudit({ actorId: user!.id, action: "create", entity: "teacher", entityId: result.insertedId.toString(), summary: `শিক্ষক profile তৈরি: ${parsed.data.name}`, after: { _id: result.insertedId, ...parsed.data, email: "", activationCodeHash: hash, activationExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), createdAt: now, updatedAt: now } });
    return NextResponse.json({ id: result.insertedId.toString(), activationCode: code }, { status: 201 });
  }
  const parsed = classSchema.safeParse(body.data);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  if (role === "admin" && (parsed.data.level !== "একাদশ" && parsed.data.level !== "দ্বাদশ" || parsed.data.year !== parsed.data.level)) return NextResponse.json({ error: "Admin শুধু একাদশ ও দ্বাদশ শ্রেণির HSC রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
  const teacher = ObjectId.isValid(parsed.data.teacherId) ? await db.collection("teachers").findOne({ _id: new ObjectId(parsed.data.teacherId) }) : null;
  if (!teacher)
    return NextResponse.json({ error: "শিক্ষক পাওয়া যায়নি" }, { status: 400 });
  if (role === "department_head" && (!department || teacher.department !== department)) return NextResponse.json({ error: "শুধু নিজের বিভাগের শিক্ষক দিয়ে ক্লাস তৈরি করতে পারবেন" }, { status: 403 });
  if (role === "department_head") {
    const course = parsed.data.courseId ? await db.collection("department_courses").findOne({ _id: new ObjectId(parsed.data.courseId), department }) : null;
    const session = await db.collection("academic_sessions").findOne({ department, session: parsed.data.academicSession });
    if (!course || course.programType !== parsed.data.programType || course.program !== parsed.data.program || course.level !== parsed.data.level || course.year !== parsed.data.year || !session) return NextResponse.json({ error: "নিজ বিভাগের Course ও Academic Session dropdown থেকে বাছুন" }, { status: 400 });
  }
  const existing = await db.collection("classes").find({ day: parsed.data.day }).toArray();
  const conflict = existing.map((doc) => ({ ...doc, id: doc._id.toString() } as unknown as ClassEntry)).find((entry) => clashes(entry, { ...parsed.data, id: "new" }));
  if (conflict) return NextResponse.json({ error: conflictMessage(conflict, { ...parsed.data, id: "new" }) }, { status: 409 });
  const result = await db.collection("classes").insertOne(parsed.data);
  await writeAdminAudit({ actorId: user!.id, action: "create", entity: "class", entityId: result.insertedId.toString(), summary: `ক্লাস যোগ: ${parsed.data.title} · ${parsed.data.batch}`, after: { _id: result.insertedId, ...parsed.data } });
  await db.collection("teacher_alerts").insertOne({
    teacherId: parsed.data.teacherId,
    department: String(teacher.department ?? ""),
    title: "নতুন ক্লাস রুটিনে যোগ হয়েছে",
    body: `${parsed.data.title} · ${parsed.data.start}–${parsed.data.end} · ${parsed.data.room}`,
    createdAt: new Date(),
    classId: result.insertedId.toString(),
  });
  return NextResponse.json({ id: result.insertedId.toString() }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const { role, department, user } = await currentRole();
  if (role !== "admin" && role !== "department_head") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  if (role === "admin" && !validPin(request)) return NextResponse.json({ error: "সম্পাদনার PIN ভুল" }, { status: 403 });
  const { kind, id } = await request.json().catch(() => ({}));
  if (!ObjectId.isValid(id ?? "") || !["teacher", "class"].includes(kind)) return NextResponse.json({ error: "ভুল অনুরোধ" }, { status: 400 });
  if (role === "admin" && kind !== "class") return NextResponse.json({ error: "Admin শুধু HSC ক্লাস রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
  if (role === "department_head" && kind === "teacher") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  if (role === "department_head") {
    const entry = await db.collection("classes").findOne({ _id: new ObjectId(id) });
    const teacher = entry && ObjectId.isValid(entry.teacherId) ? await db.collection("teachers").findOne({ _id: new ObjectId(entry.teacherId) }) : null;
    if (!teacher || !department || teacher.department !== department) return NextResponse.json({ error: "শুধু নিজের বিভাগের ক্লাস মুছতে পারবেন" }, { status: 403 });
  }
  const collection = db.collection(kind === "teacher" ? "teachers" : "classes");
  const before = await collection.findOne({ _id: new ObjectId(id) });
  if (!before) return NextResponse.json({ error: "তথ্যটি পাওয়া যায়নি" }, { status: 404 });
  if (role === "admin" && (before.level !== "একাদশ" && before.level !== "দ্বাদশ" || before.year !== before.level)) return NextResponse.json({ error: "Admin শুধু HSC ক্লাস রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
  if (kind === "class") {
    const oldClass = await db.collection("classes").findOne({ _id: new ObjectId(id) });
    const oldTeacher = oldClass?.teacherId && ObjectId.isValid(String(oldClass.teacherId)) ? await db.collection("teachers").findOne({ _id: new ObjectId(String(oldClass.teacherId)) }, { projection: { department: 1 } }) : null;
    if (oldClass?.teacherId) await db.collection("teacher_alerts").insertOne({
      teacherId: String(oldClass.teacherId),
      department: String(oldTeacher?.department ?? ""),
      title: "ক্লাসটি রুটিন থেকে সরানো হয়েছে",
      body: `${String(oldClass.title ?? "ক্লাস")} · ${String(oldClass.room ?? "কক্ষ নির্ধারিত নয়")}`,
      createdAt: new Date(),
      classId: id,
    });
  }
  if (kind === "teacher" && await db.collection("classes").findOne({ teacherId: id })) return NextResponse.json({ error: "এই শিক্ষকের ক্লাস আছে" }, { status: 409 });
  if (kind === "teacher" && await db.collection("department_heads").findOne({ teacherId: id })) return NextResponse.json({ error: "এই শিক্ষক বিভাগীয় প্রধান হিসেবেও যুক্ত; আগে সেই profile সরান" }, { status: 409 });
  await collection.deleteOne({ _id: new ObjectId(id) });
  const entity = kind as "teacher" | "class";
  await writeAdminAudit({ actorId: user!.id, action: "delete", entity, entityId: id, summary: `${entity === "teacher" ? "শিক্ষক" : "ক্লাস"} মুছেছেন: ${String(before.title ?? before.name ?? "")}`, before });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: NextRequest) {
  const { role, department, user } = await currentRole();
  if (role !== "admin" && role !== "department_head") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  if (role === "admin" && !validPin(request)) return NextResponse.json({ error: "PIN ভুল" }, { status: 403 });
  const { kind, id, data } = await request.json().catch(() => ({}));
  if (role === "admin" && kind !== "class") return NextResponse.json({ error: "Admin শুধু HSC ক্লাস রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
  if (kind === "teacher-code") {
    if (role !== "admin" || !ObjectId.isValid(id ?? "")) return NextResponse.json({ error: "অনুমতি নেই বা profile ভুল" }, { status: 403 });
    const profile = await db.collection("teachers").findOne({ _id: new ObjectId(id) });
    if (!profile) return NextResponse.json({ error: "শিক্ষক profile পাওয়া যায়নি" }, { status: 404 });
    if (profile.userId) return NextResponse.json({ error: "এই teacher account ইতিমধ্যে সক্রিয়" }, { status: 409 });
    const { code, hash } = newSetupCode();
    const now = new Date();
    await db.collection("teachers").updateOne({ _id: profile._id, userId: { $exists: false } }, { $set: { activationCodeHash: hash, activationExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), updatedAt: now } });
    await writeAdminAudit({ actorId: user!.id, action: "update", entity: "teacher", entityId: id, summary: `শিক্ষক setup code বদলেছেন: ${String(profile.name ?? "")}`, undoable: false });
    return NextResponse.json({ ok: true, activationCode: code });
  }
  if (!ObjectId.isValid(id ?? "") || !["teacher", "class"].includes(kind)) return NextResponse.json({ error: "ভুল অনুরোধ" }, { status: 400 });
  if (kind === "teacher") {
    if (role !== "admin") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
    const parsed = teacherSchema.safeParse(data);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    const departmentName = await getRegisteredDepartmentName(parsed.data.department);
    if (!departmentName) return NextResponse.json({ error: "বিভাগের তালিকা থেকে একটি বিভাগ বাছুন" }, { status: 400 });
    parsed.data.department = departmentName;
    const previous = await db.collection("teachers").findOne({ _id: new ObjectId(id) });
    if (!previous) return NextResponse.json({ error: "শিক্ষক profile পাওয়া যায়নি" }, { status: 404 });
    const updated = { ...parsed.data, updatedAt: new Date() };
    const result = await db.collection("teachers").updateOne({ _id: new ObjectId(id) }, { $set: updated });
    await db.collection("department_heads").updateMany({ teacherId: id }, { $set: { name: parsed.data.name, department: parsed.data.department, updatedAt: new Date() } });
    await writeAdminAudit({ actorId: user!.id, action: "update", entity: "teacher", entityId: id, summary: `শিক্ষক profile সম্পাদনা: ${parsed.data.name}`, before: previous, after: { ...previous, ...updated } });
    return NextResponse.json({ ok: result.matchedCount === 1 });
  }
  const parsed = classSchema.safeParse(data);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  if (role === "admin" && (parsed.data.level !== "একাদশ" && parsed.data.level !== "দ্বাদশ" || parsed.data.year !== parsed.data.level)) return NextResponse.json({ error: "Admin শুধু একাদশ ও দ্বাদশ শ্রেণির HSC রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
  if (role === "admin") {
    const existingClass = await db.collection("classes").findOne({ _id: new ObjectId(id) }, { projection: { level: 1, year: 1 } });
    if (!existingClass || (existingClass.level !== "একাদশ" && existingClass.level !== "দ্বাদশ") || existingClass.year !== existingClass.level) return NextResponse.json({ error: "Admin শুধু HSC ক্লাস রুটিন সম্পাদনা করতে পারবেন" }, { status: 403 });
  }
  const teacher = ObjectId.isValid(parsed.data.teacherId) ? await db.collection("teachers").findOne({ _id: new ObjectId(parsed.data.teacherId) }) : null;
  if (!teacher)
    return NextResponse.json({ error: "শিক্ষক পাওয়া যায়নি" }, { status: 400 });
  if (role === "department_head") {
    const old = await db.collection("classes").findOne({ _id: new ObjectId(id) });
    const oldTeacher = old && ObjectId.isValid(old.teacherId) ? await db.collection("teachers").findOne({ _id: new ObjectId(old.teacherId) }) : null;
    if (!department || teacher.department !== department || oldTeacher?.department !== department) return NextResponse.json({ error: "শুধু নিজের বিভাগের ক্লাস সম্পাদনা করতে পারবেন" }, { status: 403 });
    const course = parsed.data.courseId ? await db.collection("department_courses").findOne({ _id: new ObjectId(parsed.data.courseId), department }) : null;
    const session = await db.collection("academic_sessions").findOne({ department, session: parsed.data.academicSession });
    if (!course || course.programType !== parsed.data.programType || course.program !== parsed.data.program || course.level !== parsed.data.level || course.year !== parsed.data.year || !session) return NextResponse.json({ error: "নিজ বিভাগের Course ও Academic Session dropdown থেকে বাছুন" }, { status: 400 });
  }
  const existing = await db.collection("classes").find({ day: parsed.data.day, _id: { $ne: new ObjectId(id) } }).toArray();
  const conflict = existing.map((doc) => ({ ...doc, id: doc._id.toString() } as unknown as ClassEntry)).find((entry) => clashes(entry, { ...parsed.data, id }));
  if (conflict) return NextResponse.json({ error: conflictMessage(conflict, { ...parsed.data, id }) }, { status: 409 });
  const previous = await db.collection("classes").findOne({ _id: new ObjectId(id) });
  const updated = { ...parsed.data, updatedAt: new Date() };
  const result = await db.collection("classes").updateOne({ _id: new ObjectId(id) }, { $set: updated });
  if (previous) await writeAdminAudit({ actorId: user!.id, action: "update", entity: "class", entityId: id, summary: `ক্লাস সম্পাদনা: ${parsed.data.title}`, before: previous, after: { ...previous, ...updated } });
  if (previous) {
    const fields = ["title", "day", "start", "end", "room", "batch", "academicSession", "year", "section"] as const;
    const changed = fields.some((field) => String(previous[field] ?? "") !== String(parsed.data[field] ?? ""));
    if (changed) {
      const body = `${String(previous.title ?? "ক্লাস")} · ${String(previous.start ?? "")}–${String(previous.end ?? "")} · ${String(previous.room ?? "")} → ${parsed.data.title} · ${parsed.data.start}–${parsed.data.end} · ${parsed.data.room}`;
      const recipientIds = [...new Set([String(previous.teacherId ?? ""), parsed.data.teacherId].filter(Boolean))];
      const recipientProfiles = await db.collection("teachers").find({ _id: { $in: recipientIds.filter((teacherId) => ObjectId.isValid(teacherId)).map((teacherId) => new ObjectId(teacherId)) } }, { projection: { _id: 1, department: 1 } }).toArray();
      const departmentsByTeacher = new Map(recipientProfiles.map((profile) => [profile._id.toString(), String(profile.department ?? "")]));
      if (recipientIds.length) await db.collection("teacher_alerts").insertMany(recipientIds.map((teacherId) => ({ teacherId, department: departmentsByTeacher.get(teacherId) ?? "", title: "রুটিনে পরিবর্তন হয়েছে", body, createdAt: new Date(), classId: id })));
    }
  }
  return NextResponse.json({ ok: result.matchedCount === 1 });
}

function validPin(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}
