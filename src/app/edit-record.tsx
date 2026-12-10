"use client";

import SearchableSelect from "./searchable-select";

import { useState } from "react";
import { X } from "lucide-react";
import { DAYS, type ClassEntry, type Teacher } from "@/lib/models";
import type { AcademicSession, Department, DepartmentCourse } from "@/lib/store/api";
import TeacherProfileFields from "./teacher-profile-fields";
import RoutineLevelFields from "./routine-level-fields";
import DepartmentAcademicFields from "./department-academic-fields";

export default function EditRecord({ record, teachers, departments = [], courses, sessions, hscOnly = false, onClose, onSave }: { record: { kind: "teacher"; data: Teacher } | { kind: "class"; data: ClassEntry }; teachers: Teacher[]; departments?: Department[]; courses?: DepartmentCourse[]; sessions?: AcademicSession[]; hscOnly?: boolean; onClose: () => void; onSave: (kind: "teacher" | "class", id: string, data: object) => Promise<boolean> }) {
  const [saving, setSaving] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true);
    const form = new FormData(event.currentTarget);
    const data = { ...Object.fromEntries(form), ...(record.kind === "class" ? { day: Number(form.get("day")) } : {}) };
    const ok = await onSave(record.kind, record.data.id, data);
    setSaving(false); if (ok) onClose();
  }

  const hasDepartmentCatalog = record.kind === "class" && courses !== undefined && sessions !== undefined;
  return <div className="modal-backdrop" onClick={onClose}><div className="modal edit-modal" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={onClose} aria-label="বন্ধ"><X size={20}/></button><h2>{record.kind === "teacher" ? "শিক্ষকের তথ্য সম্পাদনা" : "ক্লাস সম্পাদনা"}</h2><form className="data-form" onSubmit={submit}>
    {record.kind === "teacher" ? <><TeacherProfileFields teacher={record.data} departments={departments}/><label>ইমেইল<input value={record.data.email || "account এখনো যুক্ত হয়নি"} readOnly/></label></> : <>
      {!hasDepartmentCatalog && <label>ক্লাস / বিষয়<input name="title" defaultValue={record.data.title} required minLength={2}/></label>}
      <div className="form-row"><label>দিন<SearchableSelect name="day" defaultValue={record.data.day}>{DAYS.map((day,index) => <option key={day} value={index}>{day}</option>)}</SearchableSelect></label><label>শিক্ষক<SearchableSelect name="teacherId" defaultValue={record.data.teacherId}>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</SearchableSelect></label></div>
      <div className="form-row"><label>শুরু<input name="start" type="time" defaultValue={record.data.start} required/></label><label>শেষ<input name="end" type="time" defaultValue={record.data.end} required/></label></div>
      {hasDepartmentCatalog ? <DepartmentAcademicFields courses={courses} sessions={sessions} initialCourseId={record.data.courseId} initialProgramType={record.data.programType} initialProgram={record.data.program} initialYear={record.data.year} initialName={record.data.title} initialSession={record.data.academicSession}/> : <><div className="form-row"><RoutineLevelFields key={record.data.id} defaultLevel={record.data.level} defaultAcademicYear={record.data.year ?? ""} hscOnly={hscOnly}/><label>ব্যাচ / গ্রুপ<input name="batch" defaultValue={record.data.batch} required/></label></div><div className="form-row"><label>Academic session<input name="academicSession" defaultValue={record.data.academicSession ?? ""} placeholder="2024-25" pattern="\d{4}-(\d{2}|\d{4})" required/></label><label>সেকশন<input name="section" defaultValue={record.data.section ?? ""} placeholder="A / B" maxLength={30} required/></label></div></>}
      {hasDepartmentCatalog && <label>সেকশন<input name="section" defaultValue={record.data.section ?? ""} placeholder="A / B" maxLength={30} required/></label>}
      <p className="routine-collision-note">একই দিনের একই সময়ের শিক্ষক বা কক্ষের সংঘর্ষ যাচাই হবে।</p>
      <div className="form-row"><label>কক্ষ<input name="room" defaultValue={record.data.room} required/></label><label>ধরন<SearchableSelect name="type" defaultValue={record.data.type}><option value="theory">সাধারণ ক্লাস</option><option value="lab">ল্যাব</option><option value="practical">প্র্যাকটিক্যাল</option></SearchableSelect></label></div>
    </>}
    <button className="primary" disabled={saving || (record.kind === "teacher" && !departments.length) || (hasDepartmentCatalog && (!courses.length || !sessions.length))}>{saving ? "সংরক্ষণ হচ্ছে…" : "পরিবর্তন সংরক্ষণ"}</button>
  </form></div></div>;
}
