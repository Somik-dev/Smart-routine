import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureDepartmentCatalog } from "@/lib/departments";

export async function GET() {
  const departments = await ensureDepartmentCatalog();
  const records = await db.collection("department_courses").find({}, {
    projection: { department: 1, programType: 1, program: 1, level: 1, year: 1, name: 1, courseCode: 1 },
  }).sort({ department: 1, year: 1, name: 1 }).toArray();

  const coursesByDepartment = new Map<string, {
    id: string;
    programType: "honours" | "degree_pass" | "masters";
    program: string;
    level: string;
    year: string;
    name: string;
    courseCode?: string;
  }[]>();

  for (const record of records) {
    if (typeof record.department !== "string" || typeof record.name !== "string" || typeof record.year !== "string") continue;
    if (record.programType !== "honours" && record.programType !== "degree_pass" && record.programType !== "masters") continue;
    const department = record.department.normalize("NFC");
    const courses = coursesByDepartment.get(department) ?? [];
    courses.push({
      id: record._id.toString(),
      programType: record.programType,
      program: typeof record.program === "string" ? record.program : "",
      level: typeof record.level === "string" ? record.level : "",
      year: record.year,
      name: record.name,
      ...(typeof record.courseCode === "string" && record.courseCode ? { courseCode: record.courseCode } : {}),
    });
    coursesByDepartment.set(department, courses);
  }

  return NextResponse.json({
    departments: departments.map((department) => {
      const name = String(department.name).normalize("NFC");
      return { id: department._id.toString(), name, courses: coursesByDepartment.get(name) ?? [] };
    }),
  }, { headers: { "Cache-Control": "no-store" } });
}
