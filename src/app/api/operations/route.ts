import { NextRequest, NextResponse } from "next/server";
import { ObjectId, type Document, type UpdateFilter } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { validAdminEditPin } from "@/lib/admin-pin";
import { writeAdminAudit } from "@/lib/admin-audit";

const assignmentSchema = z.object({ classId: z.string(), title: z.string().trim().min(2), description: z.string().trim().min(2), dueDate: z.string().min(10) });
const examDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
});
const examTimeSchema = z.string().regex(/^\d{2}:\d{2}$/).refine((value) => {
  const [hour, minute] = value.split(":").map(Number);
  return hour < 24 && minute < 60;
});
const examSchema = z.object({
  title: z.string().trim().min(2),
  department: z.string().trim().min(1),
  level: z.string().min(1),
  batch: z.string().trim().min(1),
  programType: z.enum(["hsc", "honours", "degree_pass", "masters"]),
  program: z.string().trim().min(2).max(30),
  courseId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  courseCode: z.string().trim().max(30).optional(),
  courseName: z.string().trim().max(120).optional(),
  routineGroupId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  academicSession: z.string().trim().regex(/^\d{4}-(?:\d{2}|\d{4})$/),
  year: z.string().trim().min(1).max(40),
  section: z.string().trim().min(1).max(30),
  totalMarks: z.coerce.number().finite().positive().max(10000),
  passMarks: z.coerce.number().finite().min(0).max(10000),
  date: examDateSchema,
  start: examTimeSchema,
  end: examTimeSchema,
  room: z.string().trim().min(1),
}).refine((value) => value.passMarks <= value.totalMarks, { message: "পাশ নম্বর পূর্ণ নম্বরের বেশি হতে পারবে না" }).refine((value) => {
  if (value.programType === "hsc") return value.department === "HSC" && value.program === "HSC" && (value.level === "একাদশ" || value.level === "দ্বাদশ") && value.year === value.level && value.batch === `HSC ${value.academicSession}` && value.section === "সকল";
  const levels = { honours: "অনার্স", degree_pass: "ডিগ্রি", masters: "মাস্টার্স" };
  const allowedPrograms = { honours: ["Honours"], degree_pass: ["B.A.", "B.S.S.", "B.Sc.", "B.B.S."], masters: ["Masters"] };
  const allowedYears = {
    honours: ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ"],
    degree_pass: ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ"],
    masters: ["১ম পর্ব", "শেষ বর্ষ"],
  };
  return value.level === levels[value.programType] && value.batch === `${levels[value.programType]} ${value.year}` &&
    allowedPrograms[value.programType].includes(value.program) && allowedYears[value.programType].includes(value.year);
}, { message: "প্রোগ্রাম, ব্যাচ ও বর্ষের তথ্য মিলছে না" });
const examBatchSchema = z.object({ items: z.array(examSchema).min(1).max(100) });
const submissionSchema = z.object({ assignmentId: z.string(), text: z.string().trim().min(2).max(3000) });
const PAGE_SIZE = 50;
const pageKeys = ["assignments", "exams", "presence", "classPresence", "students"] as const;

function bdDate() { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
function bdMonth() { return bdDate().slice(0, 7); }
function monthRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
  return { $gte: `${month}-01`, $lt: next };
}
function dateRange(query: Document, field: string, range: { $gte: string; $lt: string }) {
  return { ...query, [field]: range };
}
async function pageCollection(collectionName: string, filter: Document, cursor: string | null) {
  const query: Document = { ...filter };
  if (cursor) query._id = { $lt: new ObjectId(cursor) };
  const rows = await db.collection(collectionName).find(query).sort({ _id: -1 }).limit(PAGE_SIZE + 1).toArray();
  const hasMore = rows.length > PAGE_SIZE;
  const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  return { rows: page, nextCursor: hasMore ? page.at(-1)?._id.toString() ?? null : null };
}
async function countByPresence(collectionName: string, filter: Document) {
  const rows = await db.collection(collectionName).aggregate<{ _id: boolean; count: number }>([
    { $match: filter },
    { $group: { _id: "$present", count: { $sum: 1 } } },
  ]).toArray();
  return rows.reduce((total, row) => total + row.count, 0);
}
async function upsertUnique(collectionName: string, filter: Document, update: UpdateFilter<Document>) {
  const collection = db.collection(collectionName);
  try {
    await collection.updateOne(filter, update, { upsert: true });
  } catch (error) {
    if (!error || typeof error !== "object" || !("code" in error) || error.code !== 11000) throw error;
    await collection.updateOne(filter, update);
  }
}

function serialize(doc: Document) {
  const id = doc["_id"];
  return { ...doc, id: id instanceof ObjectId ? id.toString() : String(id), _id: undefined };
}
function pinOk(request: NextRequest) { return validAdminEditPin(request.headers.get("x-edit-pin")); }
async function ownsClass(classId: string, email: string) {
  if (!ObjectId.isValid(classId)) return false;
  const entry = await db.collection("classes").findOne({ _id: new ObjectId(classId) });
  if (!entry || !ObjectId.isValid(entry.teacherId)) return false;
  const teacher = await db.collection("teachers").findOne({ _id: new ObjectId(entry.teacherId) });
  return !!teacher?.email && teacher.email.toLowerCase() === email.toLowerCase();
}
async function departmentOwnsClass(classId: string, department: string) {
  if (!department || !ObjectId.isValid(classId)) return false;
  const entry = await db.collection("classes").findOne({ _id: new ObjectId(classId) });
  if (!entry || !ObjectId.isValid(entry.teacherId)) return false;
  const teacher = await db.collection("teachers").findOne({ _id: new ObjectId(entry.teacherId) });
  return teacher?.department === department;
}
async function examConflict(data: z.infer<typeof examSchema>, excludeId?: string) {
  const exams = await db.collection("exams").find({ date: data.date }).toArray();
  const examConflict = exams.find((exam) => exam._id.toString() !== excludeId && examSchedulesConflict(exam, data));
  if (examConflict) return examConflict;
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", weekday: "short" }).format(new Date(`${data.date}T12:00:00+06:00`));
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday);
  const classes = await db.collection("classes").find({ day }).toArray();
  const classConflict = classes.find((entry) => {
    const overlaps = entry.start < data.end && data.start < entry.end;
    const sameRoom = String(entry.room ?? "").trim().toLocaleLowerCase() === data.room.trim().toLocaleLowerCase();
    const sameCohort = entry.batch === data.batch && entry.academicSession === data.academicSession && entry.year === data.year && (data.section === "সকল" || entry.section === data.section);
    return overlaps && (sameRoom || sameCohort);
  });
  return classConflict ? { ...classConflict, conflictType: "class" } : undefined;
}

function hscSchedule(data: unknown) {
  if (typeof data !== "object" || data === null) return false;
  const schedule = data as Record<string, unknown>;
  return schedule.programType === "hsc" && (schedule.level === "একাদশ" || schedule.level === "দ্বাদশ") && schedule.year === schedule.level && schedule.department === "HSC" && schedule.program === "HSC" && typeof schedule.academicSession === "string" && schedule.batch === `HSC ${schedule.academicSession}` && schedule.section === "সকল";
}

function examSchedulesConflict(first: unknown, second: unknown) {
  if (!first || typeof first !== "object" || !second || typeof second !== "object") return false;
  const a = first as Record<string, unknown>;
  const b = second as Record<string, unknown>;
  const aStart = String(a.start ?? ""), aEnd = String(a.end ?? ""), bStart = String(b.start ?? ""), bEnd = String(b.end ?? "");
  if (a.date !== b.date || aStart >= bEnd || bStart >= aEnd) return false;
  const sameRoom = String(a.room ?? "").trim().toLocaleLowerCase() === String(b.room ?? "").trim().toLocaleLowerCase();
  const sameSection = String(a.section ?? "").trim().toLocaleLowerCase() === String(b.section ?? "").trim().toLocaleLowerCase() || a.section === "সকল" || b.section === "সকল";
  const sameCohort = a.department === b.department && a.programType === b.programType && a.program === b.program && a.level === b.level && a.academicSession === b.academicSession && a.batch === b.batch && a.year === b.year && sameSection;
  return sameRoom || sameCohort;
}

function examConflictMessage(conflict: unknown, next: z.infer<typeof examSchema>) {
  const current = conflict && typeof conflict === "object" ? conflict as Record<string, unknown> : {};
  const sameRoom = String(current.room ?? "").trim().toLocaleLowerCase() === next.room.trim().toLocaleLowerCase();
  const kind = current.conflictType === "class" ? "ক্লাস রুটিন" : "পরীক্ষা";
  const reason = sameRoom ? `কক্ষ ${next.room} আগে থেকেই নির্ধারিত` : "একই বর্ষ ও সেশনের সময়সূচি আগে থেকেই নির্ধারিত";
  const course = String(current.courseName ?? current.title ?? "পরীক্ষা");
  const nextCourse = next.courseName ? ` (${next.courseCode ? `${next.courseCode} · ` : ""}${next.courseName})` : "";
  return `তারিখ ও সময়ের সংঘর্ষ: ${kind} · ${course} · ${String(current.start ?? "")}–${String(current.end ?? "")} · ${String(current.room ?? "কক্ষ নেই")} — ${reason}${nextCourse}`;
}

async function departmentCatalogCourse(data: z.infer<typeof examSchema>, department: string) {
  if (!data.courseId) return null;
  const [course, session] = await Promise.all([
    db.collection("department_courses").findOne({ _id: new ObjectId(data.courseId), department }),
    db.collection("academic_sessions").findOne({ department, session: data.academicSession }),
  ]);
  return course && session && course.programType === data.programType && course.program === data.program && course.year === data.year && course.level === data.level && data.batch === `${course.level} ${course.year}` ? course : null;
}

export async function GET(request: NextRequest) {
  const { user, role, department } = await currentRole();
  if (role === "pending") return NextResponse.json({ error: "Admin-এর মাধ্যমে role নির্ধারণ করুন" }, { status: 403 });
  if (role === "guest") return NextResponse.json({ error: "লগইন প্রয়োজন" }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const month = params.get("month") ?? bdMonth();
  const date = params.get("date") ?? bdDate();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: "তারিখের filter সঠিক নয়" }, { status: 400 });
  for (const key of pageKeys) {
    const cursor = params.get(`${key}Cursor`);
    if (cursor && !ObjectId.isValid(cursor)) return NextResponse.json({ error: "পৃষ্ঠা cursor সঠিক নয়" }, { status: 400 });
  }
  const selectedClassId = params.get("classId") ?? "";
  const monitorClassId = params.get("monitorClassId") ?? selectedClassId;
  if ((selectedClassId && !ObjectId.isValid(selectedClassId)) || (monitorClassId && !ObjectId.isValid(monitorClassId))) return NextResponse.json({ error: "ক্লাসের তথ্য সঠিক নয়" }, { status: 400 });
  const [profile, teacher] = await Promise.all([
    role === "student" ? db.collection("students").findOne({ userId: user!.id }) : Promise.resolve(null),
    role === "teacher" ? db.collection("teachers").findOne({ userId: user!.id }) : Promise.resolve(null),
  ]);
  const departmentTeachers = role === "department_head" || role === "student" ? await db.collection("teachers").find({ department: department || "none", isDemo: { $ne: true } }, { projection: { _id: 1, name: 1, department: 1, userId: 1 } }).toArray() : [];
  const monitoredTeachers = role === "admin" ? await db.collection("teachers").find({ isDemo: { $ne: true } }, { projection: { _id: 1, name: 1, department: 1, userId: 1 } }).toArray() : role === "department_head" ? departmentTeachers : teacher ? [teacher] : [];
  const departmentTeacherIds = departmentTeachers.map((item) => item._id.toString());
  const classFilter: Document = role === "admin" ? { isDemo: { $ne: true } } : role === "teacher" ? { teacherId: teacher?._id.toString() ?? "none", isDemo: { $ne: true } } : { teacherId: { $in: departmentTeacherIds }, isDemo: { $ne: true } };
  if (role === "student") Object.assign(classFilter, { batch: profile?.batch ?? "none", academicSession: profile?.academicSession ?? "none", year: profile?.year ?? "none", section: profile?.section ?? "none" });
  const myClasses = role === "admin" ? null : await db.collection("classes").find(classFilter, { projection: { _id: 1, teacherId: 1, batch: 1, academicSession: 1, year: 1, section: 1 } }).toArray();
  const allowedClassIds = myClasses?.map((entry) => entry._id.toString()) ?? [];
  const targetClass = selectedClassId
    ? myClasses === null ? await db.collection("classes").findOne({ _id: new ObjectId(selectedClassId) }) : myClasses.find((entry) => entry._id.toString() === selectedClassId)
    : null;
  if (selectedClassId && !targetClass) return NextResponse.json({ error: "এই ক্লাস দেখার অনুমতি নেই" }, { status: 403 });
  const monitorTarget = monitorClassId
    ? myClasses === null ? await db.collection("classes").findOne({ _id: new ObjectId(monitorClassId) }) : myClasses.find((entry) => entry._id.toString() === monitorClassId)
    : null;
  if (monitorClassId && !monitorTarget) return NextResponse.json({ error: "এই ক্লাস দেখার অনুমতি নেই" }, { status: 403 });
  const assignmentFilter: Document = role === "admin" ? {} : { classId: { $in: allowedClassIds } };
  if (selectedClassId) assignmentFilter.classId = selectedClassId;
  const examFilter: Document = role === "student"
    ? { department: department || "none", batch: profile?.batch ?? "none" }
    : role === "department_head" || role === "teacher" ? { department: department || "none" } : {};
  dateRange(examFilter, "date", monthRange(month));
  const upcomingExamFilter: Document = { ...examFilter, date: { $gte: date, $lt: monthRange(month).$lt } };
  const [assignmentsPage, examsPage] = await Promise.all([
    pageCollection("assignments", assignmentFilter, params.get("assignmentsCursor")),
    pageCollection("exams", examFilter, params.get("examsCursor")),
  ]);
  const assignments = assignmentsPage.rows;
  const exams = examsPage.rows;
  const visibleAssignmentIds = assignments.map((item) => item._id.toString());
  const monitoredTeacherIds = monitoredTeachers.map((item) => item._id.toString());
  const monitoredUserIds = [...new Set([...monitoredTeachers.map((item) => item.userId).filter((id): id is string => typeof id === "string"), ...(role === "teacher" ? [user!.id] : [])])];
  const presenceFilter = role === "admin" ? {} : role === "teacher" || role === "department_head"
    ? { $or: [{ teacherId: { $in: monitoredTeacherIds } }, { userId: { $in: monitoredUserIds } }] }
    : { userId: "none" };
  const monthDates = monthRange(month);
  const presenceQuery = dateRange(presenceFilter as Document, "date", monthDates);
  const classPresenceFilter: Document = role === "student"
    ? { classId: "none", date: monthDates }
    : { classId: role === "admin" ? monitorClassId || { $exists: true } : monitorClassId || { $in: allowedClassIds }, date: monthDates };
  const rosterFilter: Document = { _id: { $exists: true } };
  if (targetClass && role !== "student") {
    const classTeacher = ObjectId.isValid(targetClass.teacherId) ? await db.collection("teachers").findOne({ _id: new ObjectId(targetClass.teacherId) }, { projection: { department: 1 } }) : null;
    const targetDepartment = classTeacher?.department ?? targetClass.department;
    Object.assign(rosterFilter, {
      department: targetDepartment || "__no_department__",
      batch: targetClass.batch,
      academicSession: targetClass.academicSession,
      year: targetClass.year,
      section: targetClass.section,
      ...(targetDepartment ? { $or: [{ department: targetDepartment }, { isDemo: true }] } : {}),
    });
  }
  const rosterPage = role === "student" || !targetClass
    ? { rows: [] as Document[], nextCursor: null as string | null }
    : await pageCollection("students", rosterFilter, params.get("studentsCursor"));
  const rosterIds = rosterPage.rows.map((row) => row._id.toString());
  const [submissions, submissionGroups, presencePage, classPresencePage, assignmentTotal, examTotal, upcomingExamTotal, presenceTotal, classPresenceTotal] = await Promise.all([
    role === "student" && visibleAssignmentIds.length
      ? db.collection("submissions").find({ assignmentId: { $in: visibleAssignmentIds }, studentId: profile?._id.toString() ?? "none" }).limit(PAGE_SIZE).toArray()
      : Promise.resolve([] as Document[]),
    visibleAssignmentIds.length
      ? db.collection("submissions").aggregate<{ _id: string; count: number }>([
        { $match: { assignmentId: { $in: visibleAssignmentIds } } },
        { $group: { _id: "$assignmentId", count: { $sum: 1 } } },
      ]).toArray()
      : Promise.resolve([] as { _id: string; count: number }[]),
    pageCollection("teacher_presence", presenceQuery, params.get("presenceCursor")),
    pageCollection("teacher_class_presence", classPresenceFilter, params.get("classPresenceCursor")),
    db.collection("assignments").countDocuments(assignmentFilter),
    db.collection("exams").countDocuments(examFilter),
    db.collection("exams").countDocuments(upcomingExamFilter),
    countByPresence("teacher_presence", presenceQuery),
    countByPresence("teacher_class_presence", classPresenceFilter),
  ]);
  const submissionCounts = Object.fromEntries(submissionGroups.map((row) => [row._id, row.count]));
  const submissionTotal = Object.values(submissionCounts).reduce((total, count) => total + count, 0);
  const students = rosterPage.rows.map((item) => ({ id: item._id.toString(), name: item.name, email: item.isDemo ? "ডেমো শিক্ষার্থী" : item.email, batch: item.batch }));
  const pageInfo = {
    assignments: assignmentsPage.nextCursor,
    exams: examsPage.nextCursor,
    presence: presencePage.nextCursor,
    classPresence: classPresencePage.nextCursor,
    students: rosterPage.nextCursor,
  };
  const presenceWithNames = presencePage.rows.map((row) => {
    const teacherProfile = monitoredTeachers.find((item) => item._id.toString() === row.teacherId || item.userId === row.userId);
    return { ...serialize(row), teacherId: row.teacherId ?? teacherProfile?._id.toString() ?? "", teacherName: teacherProfile?.name ?? "শিক্ষক" };
  });
  return NextResponse.json({
    assignments: assignments.map(serialize), exams: exams.map(serialize),
    submissions: submissions.map(serialize), submissionCounts, students, presence: role === "student" ? [] : presenceWithNames,
    classPresence: classPresencePage.rows.map(serialize), pageInfo,
    totals: { assignments: assignmentTotal, exams: examTotal, upcomingExams: upcomingExamTotal, submissions: submissionTotal, presence: presenceTotal, classPresence: classPresenceTotal },
  });
}

export async function POST(request: NextRequest) {
  const { user, role, department } = await currentRole();
  if (!user) return NextResponse.json({ error: "লগইন প্রয়োজন" }, { status: 401 });
  const { kind, data } = await request.json().catch(() => ({}));
  const admin = role === "admin" && pinOk(request);
  if (kind === "assignment") {
    if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু HSC ক্লাস ও পরীক্ষার রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
    const parsed = assignmentSchema.safeParse(data);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    if (!ObjectId.isValid(parsed.data.classId) || !await db.collection("classes").findOne({ _id: new ObjectId(parsed.data.classId) })) return NextResponse.json({ error: "ক্লাস পাওয়া যায়নি" }, { status: 400 });
    if (!admin && !(role === "teacher" && await ownsClass(parsed.data.classId, user.email)) && !(role === "department_head" && await departmentOwnsClass(parsed.data.classId, department))) return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
    const assignment = { ...parsed.data, createdBy: user.id, createdAt: new Date() };
    const result = await db.collection("assignments").insertOne(assignment);
    await writeAdminAudit({ actorId: user.id, action: "create", entity: "assignment", entityId: result.insertedId.toString(), summary: `অ্যাসাইনমেন্ট যোগ: ${parsed.data.title}`, after: { _id: result.insertedId, ...assignment } });
  } else if (kind === "exam-batch") {
    const parsed = examBatchSchema.safeParse(data);
    if (!parsed.success) return NextResponse.json({ error: "কোর্স ও পরীক্ষার সময়সূচি যাচাই করুন" }, { status: 400 });
    if (role !== "department_head" || !department) return NextResponse.json({ error: "এইভাবে একসঙ্গে রুটিন শুধু বিভাগীয় প্রধান তৈরি করতে পারবেন" }, { status: 403 });
    const items = parsed.data.items;
    const first = items[0];
    const sharedFields = ["title", "department", "level", "batch", "programType", "program", "academicSession", "year", "section", "totalMarks", "passMarks"] as const;
    if (items.some((item) => item.department !== department || item.start >= item.end || sharedFields.some((field) => item[field] !== first[field]))) {
      return NextResponse.json({ error: "একটি রুটিনে একই বিভাগ, প্রোগ্রাম, বর্ষ, সেশন, section ও পরীক্ষার তথ্য রাখুন; প্রতিটি course-এর date/time আলাদা দিন" }, { status: 400 });
    }
    if (new Set(items.map((item) => item.courseId)).size !== items.length) return NextResponse.json({ error: "একই course এক রুটিনে একাধিকবার বাছা হয়েছে" }, { status: 400 });
    const courses = await Promise.all(items.map((item) => departmentCatalogCourse(item, department)));
    if (courses.some((course) => !course)) return NextResponse.json({ error: "নিজ বিভাগের Course ও Academic Session dropdown থেকে বাছুন" }, { status: 400 });
    const routineGroupId = new ObjectId().toString();
    const now = new Date();
    const records = items.map((item, index) => {
      const course = courses[index]!;
      return { ...item, courseName: String(course.name ?? ""), courseCode: String(course.courseCode ?? ""), routineGroupId, createdAt: now };
    });
    for (let index = 0; index < records.length; index += 1) {
      const conflict = await examConflict(records[index]);
      if (conflict) return NextResponse.json({ error: examConflictMessage(conflict, records[index]) }, { status: 409 });
      const earlierConflict = records.slice(0, index).find((item) => examSchedulesConflict(item, records[index]));
      if (earlierConflict) return NextResponse.json({ error: examConflictMessage(earlierConflict, records[index]) }, { status: 409 });
    }
    const result = await db.collection("exams").insertMany(records);
    for (const [index, id] of Object.entries(result.insertedIds)) {
      const exam = records[Number(index)];
      await writeAdminAudit({ actorId: user.id, action: "create", entity: "exam", entityId: id.toString(), summary: `পরীক্ষার রুটিন যোগ: ${exam.courseCode ? `${exam.courseCode} · ` : ""}${exam.courseName}`, after: { _id: id, ...exam } });
    }
    return NextResponse.json({ ok: true, routineGroupId, imported: records.length }, { status: 201 });
  } else if (kind === "exam") {
    const parsed = examSchema.safeParse(data);
    if (!parsed.success || parsed.data.start >= parsed.data.end) return NextResponse.json({ error: "পরীক্ষার তথ্য ভুল" }, { status: 400 });
    if (!admin && !(role === "department_head" && department && parsed.data.department === department)) return NextResponse.json({ error: "শুধু নিজের বিভাগের পরীক্ষা তৈরি করতে পারবেন" }, { status: 403 });
    if (role === "admin" && !hscSchedule(parsed.data)) return NextResponse.json({ error: "Admin শুধু HSC পরীক্ষার রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
    const course = role === "department_head" ? await departmentCatalogCourse(parsed.data, department) : null;
    if (role === "department_head" && !course) return NextResponse.json({ error: "নিজ বিভাগের Course ও Academic Session থেকে নির্বাচন করুন" }, { status: 400 });
    const examData = course ? { ...parsed.data, courseName: String(course.name ?? ""), courseCode: String(course.courseCode ?? "") } : parsed.data;
    const conflict = await examConflict(examData);
    if (conflict) return NextResponse.json({ error: examConflictMessage(conflict, examData) }, { status: 409 });
    const exam = { ...examData, createdAt: new Date() };
    const result = await db.collection("exams").insertOne(exam);
    await writeAdminAudit({ actorId: user.id, action: "create", entity: "exam", entityId: result.insertedId.toString(), summary: `পরীক্ষার রুটিন যোগ: ${parsed.data.title}`, after: { _id: result.insertedId, ...exam } });
  } else if (kind === "attendance") {
    return NextResponse.json({ error: "সাধারণ ক্লাসে শিক্ষার্থীর উপস্থিতি নেওয়া হয় না; ইনকোর্স পরীক্ষার ফলাফল অংশে উপস্থিতি দিন" }, { status: 410 });
  } else if (kind === "submission") {
    const parsed = submissionSchema.safeParse(data);
    if (!parsed.success || !ObjectId.isValid(parsed.data.assignmentId)) return NextResponse.json({ error: "জমার তথ্য ভুল" }, { status: 400 });
    const assignment = await db.collection("assignments").findOne({ _id: new ObjectId(parsed.data.assignmentId) });
    const member = await db.collection("students").findOne({ userId: user.id });
    const assignedClass = assignment?.classId && ObjectId.isValid(assignment.classId) ? await db.collection("classes").findOne({ _id: new ObjectId(assignment.classId) }) : null;
    const assignedTeacher = assignedClass?.teacherId && ObjectId.isValid(assignedClass.teacherId) ? await db.collection("teachers").findOne({ _id: new ObjectId(assignedClass.teacherId) }) : null;
    if (role !== "student" || !member || !assignment || !member.batch || !member.department || assignedClass?.batch !== member.batch || assignedTeacher?.department !== member.department) return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
    await upsertUnique("submissions", { assignmentId: parsed.data.assignmentId, studentId: member._id.toString() }, { $set: { text: parsed.data.text, submittedAt: new Date() } });
  } else if (kind === "presence") {
    if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin উপস্থিতির তথ্য শুধু পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
    if (role === "department_head") return NextResponse.json({ error: "বিভাগীয় প্রধান শুধু উপস্থিতির তথ্য monitor করতে পারবেন" }, { status: 403 });
    const date = String(data?.date ?? ""), present = data?.present;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof present !== "boolean") return NextResponse.json({ error: "তথ্য ভুল" }, { status: 400 });
    let targetTeacher = role === "teacher" ? await db.collection("teachers").findOne({ userId: user.id }) : null;
    if (role === "admin") {
      const teacherId = String(data?.teacherId ?? "");
      if (role === "admin" && !admin) return NextResponse.json({ error: "Admin PIN প্রয়োজন" }, { status: 403 });
      if (!ObjectId.isValid(teacherId)) return NextResponse.json({ error: "শিক্ষক বাছুন" }, { status: 400 });
      targetTeacher = await db.collection("teachers").findOne({ _id: new ObjectId(teacherId) });
      if (!targetTeacher) return NextResponse.json({ error: "শিক্ষক পাওয়া যায়নি" }, { status: 404 });
    }
    if (role !== "teacher" && role !== "admin") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
    if (!targetTeacher) return NextResponse.json({ error: "আপনার শিক্ষক profile পাওয়া যায়নি" }, { status: 404 });
    const teacherId = targetTeacher._id.toString();
    const oldIdentity = targetTeacher.userId ? [{ userId: targetTeacher.userId }] : [];
    await db.collection("teacher_presence").updateOne({ $or: [{ teacherId }, ...oldIdentity], date }, { $set: { teacherId, date, present, source: "manual", markedBy: user.id, markedByRole: role, updatedAt: new Date() }, $unset: { userId: "", classId: "", classTitle: "", classStart: "", classEnd: "", room: "", classStatus: "", checkedInAt: "", classEndedAt: "" } }, { upsert: true });
    await writeAdminAudit({ actorId: user.id, action: "update", entity: "system", entityId: `teacher_presence:${teacherId}:${date}`, summary: `${targetTeacher.name} · ${date} তারিখের উপস্থিতি ${present ? "উপস্থিত" : "অনুপস্থিত"} হিসেবে সংরক্ষণ`, undoable: false });
  } else if (kind === "class-presence") {
    if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin ক্লাসের উপস্থিতির তথ্য শুধু পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
    const classId = String(data?.classId ?? ""), date = String(data?.date ?? ""), present = data?.present;
    if (!ObjectId.isValid(classId) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof present !== "boolean") return NextResponse.json({ error: "তথ্য ভুল" }, { status: 400 });
    if (!await db.collection("classes").findOne({ _id: new ObjectId(classId) })) return NextResponse.json({ error: "ক্লাস পাওয়া যায়নি" }, { status: 400 });
    if (!admin && !(role === "teacher" && await ownsClass(classId, user.email))) return NextResponse.json({ error: "বিভাগীয় প্রধান শুধু ক্লাসের উপস্থিতি monitor করতে পারবেন" }, { status: 403 });
    await upsertUnique("teacher_class_presence", { classId, date }, { $set: { present, markedBy: user.id, updatedAt: new Date() } });
    await writeAdminAudit({ actorId: user.id, action: "update", entity: "system", entityId: `class_presence:${classId}:${date}`, summary: `${date} তারিখের ক্লাস উপস্থিতি ${present ? "নিয়েছে" : "নেওয়া হয়নি"} হিসেবে সংরক্ষণ`, undoable: false });
  } else return NextResponse.json({ error: "অজানা অনুরোধ" }, { status: 400 });
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { user, role, department } = await currentRole();
  const admin = role === "admin" && pinOk(request);
  if (!admin && role !== "department_head") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  const { kind, id, data } = await request.json().catch(() => ({}));
  if (kind !== "exam" || !ObjectId.isValid(id ?? "")) return NextResponse.json({ error: "ভুল অনুরোধ" }, { status: 400 });
  const parsed = examSchema.safeParse(data);
  if (!parsed.success || parsed.data.start >= parsed.data.end) return NextResponse.json({ error: "পরীক্ষার তথ্য ভুল" }, { status: 400 });
  const old = await db.collection("exams").findOne({ _id: new ObjectId(id) });
  if (!old) return NextResponse.json({ error: "পরীক্ষা পাওয়া যায়নি" }, { status: 404 });
  if (role === "admin" && (!hscSchedule(parsed.data) || !hscSchedule(old))) return NextResponse.json({ error: "Admin শুধু HSC পরীক্ষার রুটিন সম্পাদনা করতে পারবেন" }, { status: 403 });
  if (role === "department_head" && (!department || old.department !== department || parsed.data.department !== department)) return NextResponse.json({ error: "শুধু নিজের বিভাগের পরীক্ষা সম্পাদনা করতে পারবেন" }, { status: 403 });
  const course = role === "department_head" && department ? await departmentCatalogCourse(parsed.data, department) : null;
  if (role === "department_head" && !course) return NextResponse.json({ error: "নিজ বিভাগের Course ও Academic Session থেকে নির্বাচন করুন" }, { status: 400 });
  const examData = course ? { ...parsed.data, courseName: String(course.name ?? ""), courseCode: String(course.courseCode ?? "") } : parsed.data;
  const existingResultCount = await db.collection("exam_results").countDocuments({ examId: id });
  if (existingResultCount && ["department", "courseId", "programType", "program", "academicSession", "batch", "year", "section", "totalMarks", "passMarks"].some((field) => old[field] !== examData[field as keyof typeof examData])) {
    return NextResponse.json({ error: "নম্বর যোগ হওয়ার পর পরীক্ষার বিভাগ, cohort বা নম্বরসীমা বদলানো যাবে না" }, { status: 409 });
  }
  if (old.resultsPublishedAt && (old.totalMarks !== examData.totalMarks || old.passMarks !== examData.passMarks)) {
    return NextResponse.json({ error: "প্রকাশিত ফলের পূর্ণ নম্বর বা পাশ নম্বর বদলাতে আগে ফল প্রকাশ বাতিল করুন" }, { status: 409 });
  }
  const conflict = await examConflict(examData, id);
  if (conflict) return NextResponse.json({ error: examConflictMessage(conflict, examData) }, { status: 409 });
  await db.collection("exams").updateOne({ _id: new ObjectId(id) }, { $set: examData });
  await writeAdminAudit({ actorId: user!.id, action: "update", entity: "exam", entityId: id, summary: `পরীক্ষার রুটিন সম্পাদনা: ${examData.title}`, before: old, after: { ...old, ...examData } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const { user, role, department } = await currentRole();
  const admin = role === "admin" && pinOk(request);
  if (!admin && role !== "department_head") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  const { kind, id } = await request.json().catch(() => ({}));
  if (kind !== "exam" || !ObjectId.isValid(id ?? "")) return NextResponse.json({ error: "ভুল অনুরোধ" }, { status: 400 });
  const old = await db.collection("exams").findOne({ _id: new ObjectId(id) });
  if (!old) return NextResponse.json({ error: "পরীক্ষা পাওয়া যায়নি" }, { status: 404 });
  if (role === "admin" && !hscSchedule(old)) return NextResponse.json({ error: "Admin শুধু HSC পরীক্ষার রুটিন মুছতে পারবেন" }, { status: 403 });
  if (role === "department_head" && (!department || old.department !== department)) return NextResponse.json({ error: "শুধু নিজের বিভাগের পরীক্ষা মুছতে পারবেন" }, { status: 403 });
  if (old.resultsPublishedAt) return NextResponse.json({ error: "প্রকাশিত ফলসহ পরীক্ষা মুছতে পারবেন না। আগে ফল প্রকাশ বাতিল করুন।" }, { status: 409 });
  const relatedResults = await db.collection("exam_results").find({ examId: id }).toArray();
  await db.collection("exam_results").deleteMany({ examId: id });
  await db.collection("exams").deleteOne({ _id: new ObjectId(id) });
  await writeAdminAudit({ actorId: user!.id, action: "delete", entity: "exam", entityId: id, summary: `পরীক্ষার রুটিন মুছেছেন: ${String(old.title ?? "")}`, before: { ...old, __relatedResults: relatedResults } });
  return NextResponse.json({ ok: true });
}
