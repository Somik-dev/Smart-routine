import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";

const noStore = { "Cache-Control": "no-store, max-age=0" };
const schema = z.object({ token: z.string().min(30).max(2048), message: z.string().trim().min(10).max(2000) });
function secret() { return process.env.BETTER_AUTH_SECRET ?? ""; }
function sign(payload: string) { return createHmac("sha256", secret()).update(payload).digest("base64url"); }

function verifiedStudent(token: string) {
  if (!secret()) return "";
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra) return "";
  const expected = Buffer.from(sign(payload), "base64url");
  const actual = Buffer.from(supplied, "base64url");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return "";
  try {
    const value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { studentId?: unknown; expiresAt?: unknown };
    return typeof value.studentId === "string" && ObjectId.isValid(value.studentId) && typeof value.expiresAt === "number" && value.expiresAt > Date.now() && value.expiresAt < Date.now() + 21 * 60 * 1000 ? value.studentId : "";
  } catch { return ""; }
}

export async function POST(request: NextRequest) {
  if (!secret()) return NextResponse.json({ error: "অভিযোগ জমা এখন চালু নেই" }, { status: 503, headers: noStore });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "অভিযোগটি ১০ থেকে ২০০০ অক্ষরের মধ্যে লিখুন" }, { status: 400, headers: noStore });
  const studentId = verifiedStudent(parsed.data.token);
  if (!studentId) return NextResponse.json({ error: "যাচাইয়ের মেয়াদ শেষ। roll ও registration দিয়ে আবার খুঁজুন।" }, { status: 401, headers: noStore });
  const recentCount = await db.collection("student_complaints").countDocuments({ studentId, createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
  if (recentCount >= 5) return NextResponse.json({ error: "আজ ৫টি অভিযোগ জমা হয়েছে। প্রয়োজন হলে Admin-এর সঙ্গে যোগাযোগ করুন।" }, { status: 429, headers: noStore });
  const student = await db.collection("students").findOne({ _id: new ObjectId(studentId) }, { projection: { name: 1, department: 1, batch: 1, roll: 1, academicSession: 1, year: 1, section: 1 } });
  if (!student) return NextResponse.json({ error: "শিক্ষার্থী profile পাওয়া যায়নি" }, { status: 404, headers: noStore });
  await db.collection("student_complaints").insertOne({ studentId, studentName: student.name, department: student.department, batch: student.batch, roll: student.roll, academicSession: student.academicSession, year: student.year, section: student.section, message: parsed.data.message, status: "open", createdAt: new Date() });
  return NextResponse.json({ ok: true }, { headers: noStore });
}

export async function GET() {
  const { role } = await currentRole();
  if (role !== "admin") return NextResponse.json({ error: "Admin অনুমতি প্রয়োজন" }, { status: 403, headers: noStore });
  const rows = await db.collection("student_complaints").find().sort({ createdAt: -1 }).limit(100).toArray();
  return NextResponse.json(rows.map(({ _id, ...row }) => ({ ...row, id: _id.toString() })), { headers: noStore });
}
