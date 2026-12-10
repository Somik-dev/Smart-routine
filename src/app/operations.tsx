"use client";

import SearchableSelect from "./searchable-select";

import { useEffect, useState } from "react";
import { FileText, Plus, Send } from "lucide-react";
import MonitorPanel from "./monitor-panel";
import ExamManager from "./exam-manager";
import { notifyError } from "@/lib/toast-notifications";
import { type ClassEntry, type Teacher } from "@/lib/models";
import { apiErrorMessage, useGetOperationsQuery, useSaveOperationMutation, type ExamRecord, type OperationsData, type OperationsPageKey } from "@/lib/store/api";

const pageKeys: OperationsPageKey[] = ["assignments", "exams", "presence", "classPresence", "students"];
const initialHistory = () => Object.fromEntries(pageKeys.map((key) => [key, [] as (string | undefined)[]])) as Record<OperationsPageKey, (string | undefined)[]>;
const empty: OperationsData = {
  assignments: [], exams: [], submissions: [], submissionCounts: {}, students: [], presence: [], classPresence: [],
  pageInfo: { assignments: null, exams: null, presence: null, classPresence: null, students: null },
  totals: { assignments: 0, exams: 0, upcomingExams: 0, submissions: 0, presence: 0, classPresence: 0 },
};
const bdDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);
export type OperationsSection = "assignments" | "exams" | "monitor";

function OperationsPager({ page, hasNext, busy, onPrevious, onNext }: { page: number; hasNext: boolean; busy: boolean; onPrevious: () => void; onNext: () => void }) {
  return <div className="operation-pagination">
    <button type="button" className="outline-button" disabled={busy || page <= 1} onClick={onPrevious}>আগের পৃষ্ঠা</button>
    <span>{bn(page)} পৃষ্ঠা</span>
    <button type="button" className="outline-button" disabled={busy || !hasNext} onClick={onNext}>পরের পৃষ্ঠা</button>
  </div>;
}

export default function Operations({ role, pin, classes, department, departments, teachers, initialSection = "assignments" }: { role: string; pin: string; classes: ClassEntry[]; department: string; departments: string[]; teachers: Teacher[]; initialSection?: OperationsSection }) {
  const [section, setSection] = useState<OperationsSection>(initialSection);
  const [message, setMessage] = useState("");
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState("");
  const [month, setMonth] = useState("");
  const [cursors, setCursors] = useState<Partial<Record<OperationsPageKey, string>>>({});
  const [history, setHistory] = useState<Record<OperationsPageKey, (string | undefined)[]>>(initialHistory);
  const activeClassId = classId || classes[0]?.id || "";
  const activeClass = classes.find((entry) => entry.id === activeClassId);
  const activeDate = date || bdDate();
  const canEdit = role === "teacher" || role === "department_head";
  const { data = empty, isFetching, refetch: refreshOperations } = useGetOperationsQuery({
    classId: activeClassId || undefined,
    monitorClassId: activeClassId || undefined,
    month: month || undefined,
    date: activeDate,
    cursors,
  }, { pollingInterval: section === "monitor" ? 20000 : 0, refetchOnFocus: true, refetchOnReconnect: true });
  const [saveOperation] = useSaveOperationMutation();

  useEffect(() => setSection(initialSection), [initialSection]);

  function resetPages() {
    setCursors({});
    setHistory(initialHistory());
  }
  function goNext(key: OperationsPageKey) {
    const next = data.pageInfo[key];
    if (!next) return;
    setHistory((current) => ({ ...current, [key]: [...current[key], cursors[key]] }));
    setCursors((current) => ({ ...current, [key]: next }));
  }
  function goPrevious(key: OperationsPageKey) {
    const previous = history[key];
    if (!previous.length) return;
    setCursors((current) => ({ ...current, [key]: previous[previous.length - 1] }));
    setHistory((current) => ({ ...current, [key]: current[key].slice(0, -1) }));
  }
  function pager(key: OperationsPageKey) {
    return <OperationsPager page={history[key].length + 1} hasNext={!!data.pageInfo[key]} busy={isFetching} onPrevious={() => goPrevious(key)} onNext={() => goNext(key)} />;
  }

  async function submit(kind: string, value: object, form?: HTMLFormElement) {
    try {
      await saveOperation({ kind, data: value, pin }).unwrap();
      setMessage("তথ্য সংরক্ষিত হয়েছে");
      form?.reset();
    } catch (error) {
      setMessage(apiErrorMessage(error, "তথ্য সংরক্ষণ করা যায়নি"));
    }
  }

  function printSheet(exam: ExamRecord) {
    const students = data.students.filter((student) => student.batch === exam.batch);
    const popup = window.open("", "_blank", "width=850,height=900");
    if (!popup) { setMessage("প্রিন্ট উইন্ডো খুলতে দেওয়া হয়নি"); return; }
    const safe = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
    popup.document.write(`<html lang="bn"><head><title>পরীক্ষার উপস্থিতিপত্র</title><link rel="stylesheet" href="/fonts/hind-siliguri/400.css"><link rel="stylesheet" href="/fonts/hind-siliguri/700.css"><style>body{font-family:"Hind Siliguri",sans-serif;padding:30px;color:#182b48}h1,h2,p{text-align:center}table{border-collapse:collapse;width:100%;margin-top:28px}th,td{border:1px solid #8995a8;padding:10px;text-align:left}th{background:#eef2f9}.sign{margin-top:65px;text-align:right}</style></head><body><h1>কুড়িগ্রাম সরকারি কলেজ</h1><h2>ইনকোর্স পরীক্ষার উপস্থিতিপত্র</h2><p>${safe(exam.courseCode ? `${exam.courseCode} · ` : "")}${safe(exam.courseName || exam.title)} · ${safe(exam.level)} · ${safe(exam.batch)}</p><p>${safe(exam.date)} · ${safe(exam.start)}–${safe(exam.end)} · কক্ষ ${safe(exam.room)}</p><table><tr><th>ক্রম</th><th>শিক্ষার্থীর নাম</th><th>রোল</th><th>স্বাক্ষর</th></tr>${students.map((student, index) => `<tr><td>${index + 1}</td><td>${safe(student.name)}</td><td></td><td></td></tr>`).join("")}${students.length ? "" : Array.from({ length: 20 }, (_, index) => `<tr><td>${index + 1}</td><td></td><td></td><td></td></tr>`).join("")}</table><p class="sign">দায়িত্বপ্রাপ্ত শিক্ষকের স্বাক্ষর: ____________________</p></body></html>`);
    popup.document.close(); popup.focus(); popup.print();
  }

  return <div className="operations">
    <div className="page-header"><small>ক্লাস কার্যক্রম</small><h1>অ্যাসাইনমেন্ট, ইনকোর্স পরীক্ষা ও মনিটরিং</h1><p>একটি কলেজের প্রতিদিনের একাডেমিক কাজের হিসাব।</p></div>
    {message && <div className="notice" role="status">{message}<button onClick={() => setMessage("")}>×</button></div>}
    <div className="admin-tabs ops-tabs">
      <button className={section === "assignments" ? "selected" : ""} onClick={() => setSection("assignments")}>অ্যাসাইনমেন্ট</button>
      <button className={section === "exams" ? "selected" : ""} onClick={() => setSection("exams")}>ইনকোর্স পরীক্ষা</button>
      <button className={section === "monitor" ? "selected" : ""} onClick={() => setSection("monitor")}>মনিটরিং</button>
    </div>

    {section === "assignments" && <div className="two-col">
      <section className="card">
        <div className="card-head"><div><small>ক্লাসের কাজ</small><h2>অ্যাসাইনমেন্ট</h2></div><FileText size={20}/></div>
        {data.assignments.length ? data.assignments.map((item) => <article className="assignment" key={item.id}>
          <div><strong>{item.title}</strong><span className="badge blue">জমা: {item.dueDate}</span></div>
          <p>{item.description}</p>
          <small>{classes.find((entry) => entry.id === item.classId)?.title ?? "ক্লাস"} · {bn(data.submissionCounts[item.id] ?? 0)}টি জমা</small>
          {role === "student" && <form onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; void submit("submission", { assignmentId: item.id, text: String(new FormData(form).get("text")) }, form); }}>
            <textarea name="text" required minLength={2} placeholder="আপনার অ্যাসাইনমেন্টের লেখা বা শেয়ার লিংক" defaultValue={data.submissions.find((row) => row.assignmentId === item.id)?.text ?? ""}/>
            <button className="primary"><Send size={16}/> জমা দিন</button>
          </form>}
        </article>) : <p className="muted-text">এখনো অ্যাসাইনমেন্ট নেই।</p>}
        {pager("assignments")}
      </section>

      <section className="card">
        <div className="card-head"><div><small>নতুন কাজ</small><h2>অ্যাসাইনমেন্ট দিন</h2></div><Plus size={20}/></div>
        {canEdit ? <form className="data-form" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; void submit("assignment", Object.fromEntries(new FormData(form)), form); }}>
          <p className="muted-text">যে ক্লাস বাছবেন, শুধু সেই বিভাগের একই batch, session, বর্ষ ও section-এর শিক্ষার্থীরা registration দিয়ে তথ্য খুঁজলে কাজটি দেখবে।</p>
          <label>যে ক্লাসের জন্য কাজ<SearchableSelect name="classId" required>{classes.map((entry) => <option value={entry.id} key={entry.id}>{entry.title} · {entry.batch} · {entry.academicSession || "সেশন নেই"} · {entry.year || entry.level} · Section {entry.section || "—"}</option>)}</SearchableSelect></label>
          <label>শিরোনাম<input name="title" required minLength={2}/></label>
          <label>নির্দেশনা<textarea name="description" required minLength={2}/></label>
          <label>জমার শেষ তারিখ<input name="dueDate" type="date" required/></label>
          <button className="primary" disabled={!classes.length}><Plus size={17}/> অ্যাসাইনমেন্ট যোগ</button>
        </form> : <p className="muted-text">শিক্ষক ও admin নতুন অ্যাসাইনমেন্ট যোগ করতে পারবেন।</p>}
      </section>
    </div>}

    {section === "exams" && <>
      <label className="month-filter">পরীক্ষার মাস<input type="month" value={month} onChange={(event) => { setMonth(event.target.value); resetPages(); }}/></label>
      <ExamManager exams={data.exams} role={role} department={department} departments={departments} pin={pin} printSheet={printSheet} onChanged={() => void refreshOperations()} onError={notifyError}/>
      {pager("exams")}
    </>}
    {section === "monitor" && <MonitorPanel
      role={role}
      classes={classes}
      teachers={teachers}
      classPresence={data.classPresence}
      presence={data.presence}
      month={month}
      onMonthChange={(value) => { setMonth(value); resetPages(); }}
      selectedClassId={activeClassId}
      onClassChange={(value) => { setClassId(value); resetPages(); }}
      classPresencePage={pager("classPresence")}
      presencePage={pager("presence")}
      counts={{ assignments: data.totals.assignments, submissions: data.totals.submissions, exams: data.totals.exams }}
      submit={submit}
    />}
  </div>;
}
