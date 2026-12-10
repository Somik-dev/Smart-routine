"use client";

import SearchableSelect from "./searchable-select";
import { confirmWithToast } from "@/lib/toast-notifications";

import { useState } from "react";
import { BookOpen, CalendarDays, Pencil, Plus, Trash2 } from "lucide-react";
import { apiErrorMessage, useDeleteDepartmentCatalogItemMutation, useGetDepartmentCatalogQuery, useSaveDepartmentCatalogItemMutation, type DepartmentCourse } from "@/lib/store/api";

type ProgramType = "honours" | "degree_pass" | "masters";
const programs: Record<ProgramType, { value: string; label: string }[]> = {
  honours: [{ value: "Honours", label: "Honours" }],
  degree_pass: ["B.A.", "B.S.S.", "B.Sc.", "B.B.S."].map((value) => ({ value, label: value })),
  masters: [{ value: "Masters", label: "Masters" }],
};
const years: Record<ProgramType, string[]> = {
  honours: ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ"],
  degree_pass: ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ"],
  masters: ["১ম পর্ব", "শেষ বর্ষ"],
};
const programLabels: Record<ProgramType, string> = { honours: "Honours", degree_pass: "Degree Pass", masters: "Masters" };
const currentAcademicSession = () => { const y = new Date().getFullYear(); return `${y}-${String(y + 1).slice(-2)}`; };

export default function DepartmentCatalogPanel({ department }: { department: string }) {
  const { data, isLoading, isError } = useGetDepartmentCatalogQuery();
  const [saveItem, { isLoading: saving }] = useSaveDepartmentCatalogItemMutation();
  const [deleteItem] = useDeleteDepartmentCatalogItemMutation();
  const [programType, setProgramType] = useState<ProgramType>("honours");
  const [program, setProgram] = useState("Honours");
  const [year, setYear] = useState(years.honours[0]);
  const [courseName, setCourseName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [session, setSession] = useState(currentAcademicSession());
  const [editingCourse, setEditingCourse] = useState<DepartmentCourse | null>(null);
  const [editingSession, setEditingSession] = useState<{ id: string; session: string } | null>(null);
  const [message, setMessage] = useState("");

  async function saveCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const record = editingCourse;
    try {
      await saveItem({ kind: "course", ...(record ? { id: record.id } : {}), data: { name: courseName, courseCode, programType, program, year } }).unwrap();
      setMessage(record ? "Course-এর তথ্য আপডেট হয়েছে।" : "Course তৈরি হয়েছে।");
      setEditingCourse(null); setCourseName(""); setCourseCode("");
    } catch (error) { setMessage(apiErrorMessage(error, "Course সংরক্ষণ করা যায়নি")); }
  }

  async function saveSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await saveItem({ kind: "session", ...(editingSession ? { id: editingSession.id } : {}), data: { session } }).unwrap();
      setMessage(editingSession ? "Academic Session আপডেট হয়েছে।" : "Academic Session তৈরি হয়েছে।");
      setEditingSession(null); setSession(currentAcademicSession());
    } catch (error) { setMessage(apiErrorMessage(error, "Academic Session সংরক্ষণ করা যায়নি")); }
  }

  async function remove(kind: "course" | "session", id: string, label: string) {
    if (!await confirmWithToast(`${label} মুছবেন? আগে রুটিন বা পরীক্ষায় ব্যবহৃত হয়েছে কি না যাচাই হবে।`)) return;
    try { await deleteItem({ kind, id }).unwrap(); setMessage(`${label} মুছে ফেলা হয়েছে।`); }
    catch (error) { setMessage(apiErrorMessage(error, `${label} মুছতে পারেনি`)); }
  }

  function editCourse(course: DepartmentCourse) {
    setEditingCourse(course); setCourseName(course.name); setCourseCode(course.courseCode ?? ""); setProgramType(course.programType); setProgram(course.program); setYear(course.year);
  }

  return <>
    <div className="page-header"><small>{department} বিভাগ</small><h1>Course ও Session পরিচালনা</h1><p>রুটিন ও পরীক্ষায় dropdown হিসেবে ব্যবহারের জন্য নিজের বিভাগের বর্ষভিত্তিক Course এবং Academic Session তৈরি করুন।</p></div>
    {message && <div className="notice" role="status">{message}<button type="button" onClick={() => setMessage("")} aria-label="বার্তা বন্ধ">×</button></div>}
    {isError && <div className="student-roster-error" role="alert">Course ও Session তালিকা আনা যায়নি। আবার page খুলে চেষ্টা করুন।</div>}
    {isLoading ? <div className="empty" role="status">Course ও Session তালিকা লোড হচ্ছে…</div> : <div className="department-catalog-grid">
      <section className="card">
        <div className="card-head"><div><small>Course collection</small><h2>{editingCourse ? "Course সম্পাদনা" : "নতুন Course তৈরি"}</h2></div><BookOpen size={20}/></div>
        <p className="muted-text">Course-এর নাম, প্রোগ্রাম ও বর্ষ বাছুন। একই বিভাগের একই বর্ষের Course আলাদা আলাদা রাখা যাবে।</p>
        <form className="data-form" onSubmit={saveCourse}>
          <label>Course / বিষয়ের নাম<input value={courseName} onChange={(event) => setCourseName(event.target.value)} required minLength={2} maxLength={120} placeholder="যেমন: বাংলা সাহিত্য"/></label>
          <label>Course code <small>(ঐচ্ছিক)</small><input value={courseCode} onChange={(event) => setCourseCode(event.target.value)} maxLength={30} placeholder="যেমন: 031001" inputMode="text"/></label>
          <div className="form-row"><label>প্রোগ্রাম<SearchableSelect value={programType} onChange={(event) => { const next = event.target.value as ProgramType; setProgramType(next); setProgram(programs[next][0].value); setYear(years[next][0]); }}><option value="honours">Honours</option><option value="degree_pass">Degree Pass</option><option value="masters">Masters</option></SearchableSelect></label>
            <label>{programType === "degree_pass" ? "Degree programme" : "Course group"}<SearchableSelect value={program} onChange={(event) => setProgram(event.target.value)}>{programs[programType].map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</SearchableSelect></label></div>
          <label>বর্ষ / পর্ব<SearchableSelect value={year} onChange={(event) => setYear(event.target.value)}>{years[programType].map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label>
          <div className="student-editor-actions">{editingCourse && <button type="button" className="outline-button" onClick={() => { setEditingCourse(null); setCourseName(""); setCourseCode(""); }}>বাতিল</button>}<button className="primary" disabled={saving}><Plus size={16}/>{saving ? "সংরক্ষণ হচ্ছে…" : editingCourse ? "Course আপডেট" : "Course তৈরি"}</button></div>
        </form>
        <div className="department-catalog-list-head"><h3>{department} বিভাগের Course</h3><span>{new Intl.NumberFormat("bn-BD").format(data?.courses.length ?? 0)}টি</span></div>
        {data?.courses.length ? data.courses.map((course) => <div className="department-catalog-row" key={course.id}><span><strong>{course.courseCode ? `${course.courseCode} · ` : ""}{course.name}</strong><small>{programLabels[course.programType]} · {course.program} · {course.year}</small></span><button type="button" className="edit-button" onClick={() => editCourse(course)} aria-label={`${course.name} সম্পাদনা`}><Pencil size={16}/></button><button type="button" className="student-delete-button" onClick={() => void remove("course", course.id, course.name)} aria-label={`${course.name} মুছুন`}><Trash2 size={16}/></button></div>) : <p className="muted-text">এখনো Course তৈরি হয়নি।</p>}
      </section>

      <section className="card">
        <div className="card-head"><div><small>Academic sessions collection</small><h2>{editingSession ? "Session সম্পাদনা" : "নতুন Academic Session"}</h2></div><CalendarDays size={20}/></div>
        <p className="muted-text">উদাহরণ: 2025-26। এই তালিকা রুটিন ও পরীক্ষার ফর্মে dropdown-এ দেখা যাবে।</p>
        <form className="data-form" onSubmit={saveSession}>
          <label>Academic Session<input value={session} onChange={(event) => setSession(event.target.value)} pattern="\d{4}-(\d{2}|\d{4})" placeholder="2025-26" inputMode="numeric" required/></label>
          <div className="student-editor-actions">{editingSession && <button type="button" className="outline-button" onClick={() => { setEditingSession(null); setSession(currentAcademicSession()); }}>বাতিল</button>}<button className="primary" disabled={saving}><Plus size={16}/>{saving ? "সংরক্ষণ হচ্ছে…" : editingSession ? "Session আপডেট" : "Session তৈরি"}</button></div>
        </form>
        <div className="department-catalog-list-head"><h3>{department} বিভাগের Academic Session</h3><span>{new Intl.NumberFormat("bn-BD").format(data?.sessions.length ?? 0)}টি</span></div>
        {data?.sessions.length ? data.sessions.map((item) => <div className="department-catalog-row" key={item.id}><span><strong>{item.session}</strong><small>Academic Session</small></span><button type="button" className="edit-button" onClick={() => { setEditingSession(item); setSession(item.session); }} aria-label={`${item.session} সম্পাদনা`}><Pencil size={16}/></button><button type="button" className="student-delete-button" onClick={() => void remove("session", item.id, item.session)} aria-label={`${item.session} মুছুন`}><Trash2 size={16}/></button></div>) : <p className="muted-text">এখনো Academic Session তৈরি হয়নি।</p>}
      </section>
    </div>}
  </>;
}
