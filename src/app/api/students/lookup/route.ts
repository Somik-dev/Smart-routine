import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { db } from "@/lib/db";
import { normalizeDigits, normalizeRegistrationNumber, normalizeStudentRoll } from "@/lib/student-identifiers";

const noStore = { "Cache-Control": "no-store, max-age=0" };
const lookupSchema = z.object({
  programType: z.enum(["honours", "degree_pass", "masters"]),
  academicSession: z.string().trim().regex(/^\d{4}-(?:\d{2}|\d{4})$/),
  roll: z.string().trim().min(1).max(40),
  registrationNumber: z.string().trim().min(4).max(40),
  challengeToken: z.string().min(30).max(2048),
  challengeAnswer: z.string().trim().min(1).max(4),
});

let rateLimitIndex: Promise<string> | undefined;

function secret() {
  return process.env.BETTER_AUTH_SECRET ?? "";
}

function signChallenge(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function issueComplaintToken(studentId: string) {
  const payload = Buffer.from(JSON.stringify({ studentId, expiresAt: Date.now() + 20 * 60 * 1000 })).toString("base64url");
  return `${payload}.${signChallenge(payload)}`;
}

function issueChallenge() {
  const left = randomInt(3, 19);
  const right = randomInt(2, 14);
  const payload = Buffer.from(JSON.stringify({ left, right, expiresAt: Date.now() + 5 * 60 * 1000 })).toString("base64url");
  return { prompt: `${left} + ${right} = ?`, token: `${payload}.${signChallenge(payload)}` };
}

function hasValidChallenge(token: string, answer: string) {
  if (!secret()) return false;
  const [payload, suppliedSignature, extra] = token.split(".");
  if (!payload || !suppliedSignature || extra) return false;

  const expected = Buffer.from(signChallenge(payload), "base64url");
  const supplied = Buffer.from(suppliedSignature, "base64url");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return false;

  try {
    const challenge = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { left?: unknown; right?: unknown; expiresAt?: unknown };
    if (typeof challenge.left !== "number" || typeof challenge.right !== "number" || typeof challenge.expiresAt !== "number") return false;
    if (challenge.expiresAt < Date.now() || challenge.expiresAt > Date.now() + 5 * 60 * 1000 + 1000) return false;
    return normalizeDigits(answer) === String(challenge.left + challenge.right);
  } catch {
    return false;
  }
}

async function overRateLimit(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = request.headers.get("x-real-ip")?.trim() || request.headers.get("cf-connecting-ip")?.trim() || forwarded;
  if (!secret()) return false;

  const limits = db.collection<{ _id: string; count: number; expiresAt: Date }>("student_lookup_limits");
  rateLimitIndex ??= limits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "student_lookup_limit_ttl" }).catch((error) => {
    rateLimitIndex = undefined;
    throw error;
  });
  await rateLimitIndex;

  const window = Math.floor(Date.now() / 60_000);
  const ipKey = createHmac("sha256", secret()).update(ip ?? "unknown-client").digest("hex");
  const id = `${ipKey}:${window}`;
  await limits.updateOne({ _id: id }, {
    $inc: { count: 1 },
    $setOnInsert: { expiresAt: new Date((window + 2) * 60_000) },
  }, { upsert: true });
  const record = await limits.findOne({ _id: id }, { projection: { count: 1 } });
  return Number(record?.count ?? 0) > 30;
}

function todayInBangladesh() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export async function GET() {
  if (!secret()) return NextResponse.json({ error: "Lookup যাচাই এখন চালু নেই" }, { status: 503, headers: noStore });
  return NextResponse.json(issueChallenge(), { headers: noStore });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "তথ্য ঠিকভাবে দিন" }, { status: 400, headers: noStore });

  const candidate = body as Record<string, unknown>;
  const parsed = lookupSchema.safeParse({
    ...candidate,
    academicSession: typeof candidate.academicSession === "string" ? normalizeDigits(candidate.academicSession) : candidate.academicSession,
    roll: typeof candidate.roll === "string" ? candidate.roll.trim() : candidate.roll,
    registrationNumber: typeof candidate.registrationNumber === "string" ? candidate.registrationNumber.trim() : candidate.registrationNumber,
  });
  if (!parsed.success) return NextResponse.json({ error: "প্রোগ্রাম, সেশন, roll ও registration number যাচাই করুন" }, { status: 400, headers: noStore });

  if (await overRateLimit(request)) return NextResponse.json({ error: "অনেকবার চেষ্টা হয়েছে। এক মিনিট পর আবার চেষ্টা করুন।" }, { status: 429, headers: noStore });
  if (!hasValidChallenge(parsed.data.challengeToken, parsed.data.challengeAnswer)) {
    return NextResponse.json({ error: "গণিতের উত্তর মেলেনি বা প্রশ্নটির মেয়াদ শেষ। নতুন প্রশ্ন নিয়ে চেষ্টা করুন।" }, { status: 400, headers: noStore });
  }

  const rawSession = String(candidate.academicSession ?? "").trim();
  const rawRoll = parsed.data.roll.trim();
  const rawRegistration = parsed.data.registrationNumber.trim();
  const studentFilter = {
    programType: parsed.data.programType,
    academicSession: { $in: [...new Set([normalizeDigits(rawSession), rawSession])] },
    rollSearch: { $in: [...new Set([normalizeStudentRoll(rawRoll), rawRoll.toLocaleLowerCase()])] },
    registrationSearch: { $in: [...new Set([normalizeRegistrationNumber(rawRegistration), rawRegistration.toLocaleUpperCase()])] },
  };
  const matches = await db.collection("students").find(studentFilter, {
    projection: { name: 1, department: 1, batch: 1, roll: 1, programType: 1, program: 1, subject: 1, year: 1, academicSession: 1, section: 1, registrationNumber: 1, isDemo: 1 },
  }).limit(2).toArray();

  if (!matches.length) return NextResponse.json({ error: "এই তথ্য দিয়ে কোনো শিক্ষার্থী profile পাওয়া যায়নি। সেশন, roll ও registration number মিলিয়ে দেখুন।" }, { status: 404, headers: noStore });
  if (matches.length > 1) return NextResponse.json({ error: "একাধিক profile মিলে গেছে। বিভাগীয় প্রধানকে তথ্য যাচাই করতে বলুন।" }, { status: 409, headers: noStore });

  const student = matches[0];
  const department = typeof student.department === "string" ? student.department : "";
  const batch = typeof student.batch === "string" ? student.batch : "";
  const teachers = department ? await db.collection("teachers").find({ department, isDemo: { $ne: true } }, { projection: { _id: 1, name: 1, designation: 1 } }).toArray() : [];
  const teacherIds = teachers.map((teacher) => teacher._id.toString());
  const teacherById = new Map(teachers.map((teacher) => [teacher._id.toString(), { name: teacher.name, designation: teacher.designation }]));
  const [classes, departmentClasses, exams, studentResults] = await Promise.all([
    teacherIds.length && batch ? db.collection("classes").find({
      teacherId: { $in: teacherIds },
      batch,
      academicSession: student.academicSession,
      year: student.year,
      section: student.section,
    }).sort({ day: 1, start: 1 }).limit(100).toArray() : Promise.resolve([]),
    teacherIds.length ? db.collection("classes").find({ teacherId: { $in: teacherIds }, academicSession: student.academicSession })
      .sort({ day: 1, start: 1 }).limit(500).toArray() : Promise.resolve([]),
    department ? db.collection("exams").find({ department, date: { $gte: todayInBangladesh() } }, {
      projection: { title: 1, level: 1, batch: 1, date: 1, start: 1, end: 1, room: 1 },
    }).sort({ date: 1, start: 1 }).limit(25).toArray() : Promise.resolve([]),
    db.collection("exam_results").find({ studentId: student._id.toString(), department, academicSession: student.academicSession }, {
      projection: { examId: 1, marksObtained: 1, status: 1 },
    }).limit(100).toArray(),
  ]);
  const assignmentClassIds = classes.map((entry) => entry._id.toString());
  const assignments = assignmentClassIds.length
    ? await db.collection("assignments").find({ classId: { $in: assignmentClassIds } }, {
      projection: { classId: 1, title: 1, description: 1, dueDate: 1, createdAt: 1 },
    }).sort({ dueDate: 1, _id: -1 }).limit(100).toArray()
    : [];
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", weekday: "short" }).format(new Date());
  const todayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday);
  const todayClassIds = classes.filter((entry) => entry.day === todayIndex).map((entry) => entry._id.toString());
  const sessions = todayClassIds.length ? await db.collection("teacher_class_sessions").find({ classId: { $in: todayClassIds }, date: todayInBangladesh() }, { projection: { classId: 1, status: 1, roomOverride: 1 } }).toArray() : [];
  const sessionsByClass = new Map(sessions.map((session) => [String(session.classId), session]));
  const resultExamIds = [...new Set(studentResults.map((result) => String(result.examId)).filter(ObjectId.isValid))].map((id) => new ObjectId(id));
  const publishedExams = resultExamIds.length ? await db.collection("exams").find({
    _id: { $in: resultExamIds },
    department,
    academicSession: student.academicSession,
    resultsPublishedAt: { $type: "date" },
  }, { projection: { title: 1, date: 1, totalMarks: 1, passMarks: 1, resultsPublishedAt: 1 } }).toArray() : [];
  const publishedExamById = new Map(publishedExams.map((exam) => [exam._id.toString(), exam]));
  const publishedResults = studentResults.flatMap((result) => {
    const exam = publishedExamById.get(String(result.examId));
    if (!exam) return [];
    return [{
      examId: String(result.examId),
      title: exam.title,
      date: exam.date,
      marksObtained: Number(result.marksObtained ?? 0),
      totalMarks: Number(exam.totalMarks ?? 0),
      passMarks: Number(exam.passMarks ?? 0),
      status: result.status === "absent" ? "absent" : "present",
    }];
  }).sort((left, right) => String(right.date).localeCompare(String(left.date)));

  return NextResponse.json({
    complaintToken: issueComplaintToken(student._id.toString()),
    student: {
      name: student.name,
      department,
      batch,
      roll: student.roll,
      programType: student.programType,
      program: student.program,
      subject: student.subject,
      year: student.year,
      academicSession: student.academicSession,
      section: student.section ?? "",
      registrationNumber: student.registrationNumber,
      isDemo: !!student.isDemo,
    },
    classes: classes.map((entry) => ({
      day: entry.day,
      start: entry.start,
      end: entry.end,
      title: entry.title,
      room: entry.room,
      type: entry.type,
      teacherName: teacherById.get(entry.teacherId)?.name ?? "শিক্ষক",
      teacherDesignation: teacherById.get(entry.teacherId)?.designation ?? "",
      ...(sessionsByClass.has(entry._id.toString()) ? { status: sessionsByClass.get(entry._id.toString())?.status, roomOverride: sessionsByClass.get(entry._id.toString())?.roomOverride } : {}),
    })),
    departmentClasses: departmentClasses.map((entry) => ({
      day: entry.day,
      start: entry.start,
      end: entry.end,
      title: entry.title,
      batch: entry.batch,
      year: entry.year,
      section: entry.section,
      room: entry.room,
      teacherName: teacherById.get(entry.teacherId)?.name ?? "শিক্ষক",
    })),
    exams: exams.map((exam) => ({
      title: exam.title,
      date: exam.date,
      start: exam.start,
      end: exam.end,
      room: exam.room,
    })),
    examResults: publishedResults,
    assignments: assignments.map((assignment) => ({
      id: assignment._id.toString(),
      classId: String(assignment.classId ?? ""),
      title: String(assignment.title ?? "অ্যাসাইনমেন্ট"),
      description: String(assignment.description ?? ""),
      dueDate: String(assignment.dueDate ?? ""),
      teacherName: teacherById.get(String(classes.find((entry) => entry._id.toString() === String(assignment.classId))?.teacherId ?? ""))?.name ?? "শিক্ষক",
    })),
  }, { headers: noStore });
}
