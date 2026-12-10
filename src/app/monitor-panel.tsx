"use client";

import SearchableSelect from "./searchable-select";

import { useState } from "react";
import { ClipboardCheck } from "lucide-react";
import type { ClassEntry, Teacher } from "@/lib/models";

type ClassPresence = { id: string; classId: string; date: string; present: boolean };
type TeacherPresence = { id: string; teacherId: string; teacherName: string; date: string; present: boolean; source?: string; classTitle?: string; room?: string; classStatus?: "in_progress" | "completed" | "cancelled"; checkedInAt?: string; classEndedAt?: string; markedByRole?: "teacher" | "department_head" | "admin" };
type Counts = { assignments: number; submissions: number; exams: number };

export default function MonitorPanel({ role, classes, teachers, classPresence, presence, month, onMonthChange, selectedClassId, onClassChange, classPresencePage, presencePage, counts, submit }: {
  role: string;
  classes: ClassEntry[];
  teachers: Teacher[];
  classPresence: ClassPresence[];
  presence: TeacherPresence[];
  month: string;
  onMonthChange: (month: string) => void;
  selectedClassId: string;
  onClassChange: (classId: string) => void;
  classPresencePage: React.ReactNode;
  presencePage: React.ReactNode;
  counts: Counts;
  submit: (kind: string, data: object) => Promise<void>;
}) {
  const [teacherId, setTeacherId] = useState(""), [date, setDate] = useState("");
  const activeClassId = selectedClassId || classes[0]?.id || "";
  const activeTeacherId = teacherId || teachers[0]?.id || "";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const activeDate = date || today;
  const monthClasses = classPresence.filter((row) => !month || row.date.startsWith(month));
  const monthTeachers = presence.filter((row) => !month || row.date.startsWith(month));
  const weeks = [1, 2, 3, 4, 5].map((week) => ({ week, rows: monthClasses.filter((row) => Math.ceil(Number(row.date.slice(8, 10)) / 7) === week) }));
  const canEdit = role === "teacher";
  const canManageTeacherPresence = false;

  return <div className="two-col">
    <section className="card">
      <div className="card-head"><div><small>ক্লাস কার্যক্রম</small><h2>ক্লাস হয়েছে কি না</h2></div><ClipboardCheck size={20}/></div>
      {canEdit ? <>
        <div className="form-row">
          <label>ক্লাস<SearchableSelect value={activeClassId} onChange={(event) => onClassChange(event.target.value)}>{classes.map((entry) => <option key={entry.id} value={entry.id}>{entry.title} · {entry.batch}</option>)}</SearchableSelect></label>
          <label>তারিখ<input type="date" value={activeDate} onChange={(event) => setDate(event.target.value)}/></label>
        </div>
        <div className="monitor-actions">
          <button className="outline-button" disabled={!activeClassId} onClick={() => submit("class-presence", { classId: activeClassId, date: activeDate, present: true })}>ক্লাস নিয়েছেন</button>
          <button className="outline-button" disabled={!activeClassId} onClick={() => submit("class-presence", { classId: activeClassId, date: activeDate, present: false })}>ক্লাস হয়নি</button>
        </div>
        {canManageTeacherPresence ? <>
          <label>শিক্ষক<SearchableSelect value={activeTeacherId} onChange={(event) => setTeacherId(event.target.value)}>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</SearchableSelect></label>
          <div className="monitor-actions">
            <button className="outline-button" disabled={!activeTeacherId} onClick={() => submit("presence", { teacherId: activeTeacherId, date: today, present: true })}>শিক্ষক উপস্থিত</button>
            <button className="outline-button" disabled={!activeTeacherId} onClick={() => submit("presence", { teacherId: activeTeacherId, date: today, present: false })}>শিক্ষক অনুপস্থিত</button>
          </div>
        </> : <div className="monitor-actions">
          <button className="outline-button" onClick={() => submit("presence", { date: today, present: true })}>আজ উপস্থিত</button>
          <button className="outline-button" onClick={() => submit("presence", { date: today, present: false })}>আজ অনুপস্থিত</button>
        </div>}
      </> : <p className="muted-text">{role === "admin" ? "Admin এখানে কলেজের উপস্থিতি ও ক্লাসের অবস্থা পর্যবেক্ষণ করবেন।" : "বিভাগীয় প্রধান এখানে উপস্থিতি ও ক্লাসের অবস্থা পর্যবেক্ষণ করবেন।"}</p>}
      <label className="month-filter">মাস <input type="month" value={month} onChange={(event) => onMonthChange(event.target.value)}/></label>
      {monthClasses.length ? monthClasses.map((row) => <div className="admin-row" key={row.id}>
        <span><strong>{classes.find((entry) => entry.id === row.classId)?.title ?? "ক্লাস"}</strong><small>{row.date}</small></span>
        <span className={`badge ${row.present ? "green" : "orange"}`}>{row.present ? "নিয়েছেন" : "হয়নি"}</span>
      </div>) : <p className="muted-text">এই মাসে ক্লাসের রেকর্ড নেই।</p>}
      {classPresencePage}
    </section>

    <section className="card">
      <div className="card-head"><div><small>{role === "admin" ? "কলেজব্যাপী মনিটরিং" : "বিভাগীয় মনিটরিং"}</small><h2>শিক্ষকের অবস্থান ও উপস্থিতি</h2></div></div>
      <div className="monitor-stat"><span>নির্বাচিত মাসে ক্লাস নিয়েছেন · এই পৃষ্ঠা</span><strong>{monthClasses.filter((row) => row.present).length}</strong></div>
      <div className="monitor-stat"><span>নির্বাচিত মাসে ক্লাস হয়নি · এই পৃষ্ঠা</span><strong>{monthClasses.filter((row) => !row.present).length}</strong></div>
      {weeks.filter((item) => item.rows.length).map((item) => <div className="monitor-stat" key={item.week}><span>{item.week} নম্বর সপ্তাহ · ক্লাস নিয়েছেন</span><strong>{item.rows.filter((row) => row.present).length} / {item.rows.length}</strong></div>)}
      <div className="monitor-stat"><span>অ্যাসাইনমেন্ট / বর্তমান পাতার জমা</span><strong>{counts.assignments} / {counts.submissions}</strong></div>
      <div className="monitor-stat"><span>ইনকোর্স পরীক্ষা</span><strong>{counts.exams}</strong></div>
      <div className="monitor-stat"><span>শিক্ষক উপস্থিতি · এই পৃষ্ঠা</span><strong>{monthTeachers.filter((row) => row.present).length} / {monthTeachers.length}</strong></div>
      {monthTeachers.length ? monthTeachers.map((row) => <div className="admin-row" key={row.id}>
        <span><strong>{row.teacherName}</strong><small>{row.date}{row.source === "routine" && row.classTitle ? ` · ${row.classTitle} · কক্ষ ${row.room || "—"} · ${row.classStatus === "in_progress" ? "ক্লাসে আছেন" : row.classStatus === "cancelled" ? "ক্লাস বাতিল" : "ক্লাস শেষ"}` : ""}{row.checkedInAt ? ` · শুরু ${new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(row.checkedInAt))}` : ""}{row.classEndedAt ? ` · শেষ ${new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(row.classEndedAt))}` : ""}{row.markedByRole ? ` · ${row.markedByRole === "teacher" ? "শিক্ষক" : row.markedByRole === "department_head" ? "বিভাগীয় প্রধান" : "Admin"} চিহ্নিত` : ""}</small></span>
        <span className={`badge ${row.present ? row.classStatus === "in_progress" ? "orange" : "green" : "orange"}`}>{row.present ? row.classStatus === "in_progress" ? "ক্লাসে উপস্থিত" : row.classStatus === "cancelled" ? "উপস্থিত · বাতিল" : "উপস্থিত" : "অনুপস্থিত"}</span>
      </div>) : <p className="muted-text">এই মাসে শিক্ষক উপস্থিতির রেকর্ড নেই।</p>}
      {presencePage}
    </section>
  </div>;
}
