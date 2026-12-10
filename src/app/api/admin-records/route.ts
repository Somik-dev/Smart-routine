import { NextRequest, NextResponse } from "next/server";
import type { Document } from "mongodb";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";

function escaped(value: string) { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

export async function GET(request: NextRequest) {
  const { role } = await currentRole();
  if (role !== "admin") return NextResponse.json({ error: "Admin অনুমতি প্রয়োজন" }, { status: 403 });
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind");
  if (kind !== "teachers" && kind !== "classes") return NextResponse.json({ error: "তথ্যের ধরন সঠিক নয়" }, { status: 400 });
  const q = (params.get("q") ?? "").trim().slice(0, 100);
  const department = (params.get("department") ?? "").trim().slice(0, 100);
  const day = params.get("day") ?? "";
  const level = params.get("level") ?? "";
  const page = Math.max(1, Math.min(10000, Number(params.get("page") ?? "1") || 1));
  const limit = Math.max(1, Math.min(500, Number(params.get("limit") ?? "20") || 20));
  const filter: Document = {};

  if (kind === "teachers") {
    if (department) filter.department = department;
    if (q) {
      const regex = { $regex: escaped(q), $options: "i" };
      filter.$or = [{ name: regex }, { designation: regex }, { department: regex }, { email: regex }, { code: regex }];
    }
    const [records, totalCount] = await Promise.all([
      db.collection("teachers").find({ ...filter, isDemo: { $ne: true } }).sort({ name: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).toArray(),
      db.collection("teachers").countDocuments({ ...filter, isDemo: { $ne: true } }),
    ]);
    return NextResponse.json({ records: records.map((teacher) => {
      const { _id, userId, activationCodeHash, activationExpiresAt, ...fields } = teacher;
      return { ...fields, id: _id.toString(), email: userId ? teacher.email : "", activated: !!userId };
    }), totalCount, page, pageSize: limit });
  }

  if (day !== "" && (!/^\d$/.test(day) || Number(day) > 6)) return NextResponse.json({ error: "দিনের filter সঠিক নয়" }, { status: 400 });
  if (day !== "") filter.day = Number(day);
  if (level && level !== "একাদশ" && level !== "দ্বাদশ") return NextResponse.json({ error: "Admin শুধু HSC ক্লাস রুটিন পরিচালনা করতে পারবেন" }, { status: 403 });
  filter.level = level || { $in: ["একাদশ", "দ্বাদশ"] };
  if (q) {
    const regex = { $regex: escaped(q), $options: "i" };
    const matchingTeachers = await db.collection("teachers").find({ $or: [{ name: regex }, { department: regex }] }, { projection: { _id: 1 } }).toArray();
    filter.$or = [{ title: regex }, { batch: regex }, { room: regex }, { academicSession: regex }, { year: regex }, { section: regex }, { teacherId: { $in: matchingTeachers.map((teacher) => teacher._id.toString()) } }];
  }
  const [records, totalCount] = await Promise.all([
    db.collection("classes").find({ ...filter, isDemo: { $ne: true } }).sort({ day: 1, start: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).toArray(),
    db.collection("classes").countDocuments({ ...filter, isDemo: { $ne: true } }),
  ]);
  return NextResponse.json({ records: records.map((entry) => { const { _id, ...fields } = entry; return { ...fields, id: _id.toString() }; }), totalCount, page, pageSize: limit });
}
