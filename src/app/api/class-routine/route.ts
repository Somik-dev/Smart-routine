import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { db } from "@/lib/db";

const noStore = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const classes = await db.collection("classes")
    .find({ isDemo: { $ne: true } })
    .project({
      day: 1,
      start: 1,
      end: 1,
      title: 1,
      level: 1,
      batch: 1,
      academicSession: 1,
      year: 1,
      section: 1,
      room: 1,
      teacherId: 1,
      type: 1,
    })
    .sort({ day: 1, start: 1 })
    .toArray();

  const teacherIds = [...new Set(classes.map((entry) => String(entry.teacherId ?? "")).filter(ObjectId.isValid))];
  const teachers = teacherIds.length
    ? await db.collection("teachers").find({ _id: { $in: teacherIds.map((id) => new ObjectId(id)) } }).project({ name: 1 }).toArray()
    : [];

  return NextResponse.json({
    classes: classes.map(({ _id, ...entry }) => ({ id: (_id as ObjectId).toString(), ...entry })),
    teachers: teachers.map(({ _id, name }) => ({ id: (_id as ObjectId).toString(), name })),
  }, { headers: noStore });
}
