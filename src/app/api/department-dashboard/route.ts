import { NextResponse } from "next/server";
import type { Document } from "mongodb";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";

function dhakaDate() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function dhakaTime() {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
}

function addDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export async function GET() {
  const { role, department } = await currentRole();
  if (role !== "department_head" || !department) return NextResponse.json({ error: "বিভাগীয় প্রধানের অনুমতি প্রয়োজন" }, { status: 403 });

  const today = dhakaDate();
  const now = dhakaTime();
  const upcomingEnd = addDays(today, 30);
  const [upcomingCount, upcomingExams, incompleteResultSummary] = await Promise.all([
    db.collection("exams").countDocuments({ department, date: { $gte: today, $lte: upcomingEnd } }),
    db.collection("exams").find(
      { department, date: { $gte: today, $lte: upcomingEnd } },
      { projection: { title: 1, date: 1, start: 1, end: 1, room: 1, batch: 1 } },
    ).sort({ date: 1, start: 1 }).limit(4).toArray(),
    db.collection("exams").aggregate<{
      stats: { examCount: number; missingStudentCount: number }[];
      exams: (Document & { studentCount: number; recordedCount: number; missingCount: number })[];
    }>([
      { $match: {
        department,
        resultsPublishedAt: { $exists: false },
        $or: [{ date: { $lt: today } }, { date: today, end: { $lte: now } }],
        programType: { $type: "string", $nin: [""] },
        program: { $type: "string", $nin: [""] },
        academicSession: { $type: "string", $nin: [""] },
        batch: { $type: "string", $nin: [""] },
        year: { $type: "string", $nin: [""] },
        section: { $type: "string", $nin: [""] },
      } },
      { $lookup: {
        from: "students",
        let: { department: "$department", programType: "$programType", program: "$program", academicSession: "$academicSession", batch: "$batch", year: "$year", section: "$section" },
        pipeline: [
          { $match: { $expr: { $and: [
            { $eq: ["$department", "$$department"] }, { $eq: ["$programType", "$$programType"] },
            { $eq: ["$program", "$$program"] }, { $eq: ["$academicSession", "$$academicSession"] },
            { $eq: ["$batch", "$$batch"] }, { $eq: ["$year", "$$year"] }, { $eq: ["$section", "$$section"] },
          ] } } },
          { $count: "value" },
        ],
        as: "cohortCount",
      } },
      { $lookup: {
        from: "exam_results",
        let: { examId: { $toString: "$_id" } },
        pipeline: [ { $match: { $expr: { $eq: ["$examId", "$$examId"] } } }, { $count: "value" } ],
        as: "resultCount",
      } },
      { $set: {
        studentCount: { $ifNull: [{ $arrayElemAt: ["$cohortCount.value", 0] }, 0] },
        recordedCount: { $ifNull: [{ $arrayElemAt: ["$resultCount.value", 0] }, 0] },
      } },
      { $match: { $expr: { $and: [{ $gt: ["$studentCount", 0] }, { $lt: ["$recordedCount", "$studentCount"] }] } } },
      { $set: { missingCount: { $subtract: ["$studentCount", "$recordedCount"] } } },
      { $facet: {
        stats: [{ $group: { _id: null, examCount: { $sum: 1 }, missingStudentCount: { $sum: "$missingCount" } } }],
        exams: [ { $sort: { date: -1, end: -1 } }, { $limit: 4 }, { $project: { title: 1, date: 1, studentCount: 1, recordedCount: 1, missingCount: 1 } } ],
      } },
    ]).toArray(),
  ]);

  const incomplete = incompleteResultSummary[0];
  return NextResponse.json({
    upcoming: {
      totalCount: upcomingCount,
      exams: upcomingExams.map((exam) => ({ id: exam._id.toString(), title: exam.title, date: exam.date, start: exam.start, end: exam.end, room: exam.room, batch: exam.batch })),
    },
    incompleteResults: {
      examCount: incomplete?.stats[0]?.examCount ?? 0,
      missingStudentCount: incomplete?.stats[0]?.missingStudentCount ?? 0,
      exams: (incomplete?.exams ?? []).map((exam) => ({ id: exam._id.toString(), title: exam.title, date: exam.date, studentCount: exam.studentCount, recordedCount: exam.recordedCount, missingCount: exam.missingCount })),
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
