"use client";

import SearchableSelect from "./searchable-select";

import { useEffect, useMemo, useState } from "react";
import type { AcademicSession, DepartmentCourse } from "@/lib/store/api";

const programLabels = { honours: "Honours", degree_pass: "Degree Pass", masters: "Masters" };

export default function DepartmentAcademicFields({ courses, sessions, initialCourseId = "", initialProgramType, initialProgram, initialYear, initialName, initialSession = "" }: {
  courses: DepartmentCourse[];
  sessions: AcademicSession[];
  initialCourseId?: string;
  initialProgramType?: string;
  initialProgram?: string;
  initialYear?: string;
  initialName?: string;
  initialSession?: string;
}) {
  const courseOptions = useMemo(() => courses, [courses]);
  const initial = courseOptions.find((course) => course.id === initialCourseId) ?? courseOptions.find((course) => course.programType === initialProgramType && course.program === initialProgram && course.year === initialYear) ?? courseOptions.find((course) => course.name === initialName && course.year === initialYear) ?? courseOptions[0];
  const [courseId, setCourseId] = useState(initial?.id ?? "");
  const [session, setSession] = useState(sessions.some((item) => item.session === initialSession) ? initialSession : sessions[0]?.session ?? "");
  useEffect(() => {
    if (courses.length && !courses.some((item) => item.id === courseId)) setCourseId(initial?.id ?? courses[0].id);
    if (sessions.length && !sessions.some((item) => item.session === session)) setSession(sessions.find((item) => item.session === initialSession)?.session ?? sessions[0].session);
  }, [courses, courseId, initial?.id, initialSession, session, sessions]);
  const course = courseOptions.find((item) => item.id === courseId);
  return <>
    <label>বর্ষভিত্তিক Course<SearchableSelect name="courseId" value={courseId} onChange={(event) => setCourseId(event.target.value)} required disabled={!courseOptions.length}><option value="">{courseOptions.length ? "Course বাছুন" : "আগে Course তৈরি করুন"}</option>{courseOptions.map((item) => <option key={item.id} value={item.id}>{item.year} · {item.name} · {programLabels[item.programType]}</option>)}</SearchableSelect></label>
    <input type="hidden" name="title" value={course?.name ?? ""}/>
    <input type="hidden" name="level" value={course?.level ?? ""}/>
    <input type="hidden" name="year" value={course?.year ?? ""}/>
    <input type="hidden" name="batch" value={course ? `${course.level} ${course.year}` : ""}/>
    <input type="hidden" name="programType" value={course?.programType ?? ""}/>
    <input type="hidden" name="program" value={course?.program ?? ""}/>
    <label>Academic Session<SearchableSelect name="academicSession" value={session} onChange={(event) => setSession(event.target.value)} required disabled={!sessions.length}><option value="">{sessions.length ? "Session বাছুন" : "আগে Academic Session তৈরি করুন"}</option>{sessions.map((item) => <option key={item.id} value={item.session}>{item.session}</option>)}</SearchableSelect></label>
  </>;
}
