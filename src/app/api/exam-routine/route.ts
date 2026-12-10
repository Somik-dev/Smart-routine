import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { db } from "@/lib/db";

const noStore = { "Cache-Control": "no-store, max-age=0" };

function todayInBangladesh() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export async function GET() {
  const exams = await db.collection("exams")
    .find({ date: { $gte: todayInBangladesh() } })
    .project({
      title: 1,
      courseCode: 1,
      courseName: 1,
      routineGroupId: 1,
      department: 1,
      level: 1,
      program: 1,
      batch: 1,
      academicSession: 1,
      year: 1,
      section: 1,
      date: 1,
      start: 1,
      end: 1,
      room: 1,
    })
    .sort({ date: 1, start: 1 })
    .limit(500)
    .toArray();

  return NextResponse.json(exams.map(({ _id, ...exam }) => ({ id: (_id as ObjectId).toString(), ...exam })), { headers: noStore });
}
