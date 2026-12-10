"use client";

import SearchableSelect from "./searchable-select";
import { confirmWithToast } from "@/lib/toast-notifications";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Pencil, Plus, RefreshCw, Search, Trash2, UserPlus, Users, X } from "lucide-react";
import { DAYS, LEVELS, programLevelLabel, type ClassEntry, type Teacher } from "@/lib/models";
import EditRecord from "./edit-record";
import BulkImportPanel from "./bulk-import-panel";
import LaterModules from "./later-modules";
import DepartmentAcademicFields from "./department-academic-fields";
import { apiErrorMessage, useCreateStudentMutation, useDeleteStudentMutation, useGetDepartmentCatalogQuery, useGetStudentsQuery, useUpdateStudentMutation, type StudentRecord } from "@/lib/store/api";

export default function DepartmentPanel({ view, department, teachers, classes, save, update, remove, onOperations, onImported }: { view: "classes" | "students"; department: string; teachers: Teacher[]; classes: ClassEntry[]; save: (kind: "class", data: object, form: HTMLFormElement) => Promise<void>; update: (kind: "class", id: string, data: object) => Promise<boolean>; remove: (kind: "class", id: string) => Promise<void>; onOperations: (section: "assignments" | "exams" | "monitor") => void; onImported: () => void | Promise<void> }) {
  const [editing, setEditing] = useState<ClassEntry | null>(null);
  const [classSearch, setClassSearch] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [classPage, setClassPage] = useState(1);
  const { data: catalog } = useGetDepartmentCatalogQuery(undefined, { skip: view !== "classes" });
  const pageSize = 10;
  const nameOf = (id: string) => teachers.find((teacher) => teacher.id === id)?.name ?? "শিক্ষক";
  const filteredClasses = useMemo(() => {
    const query = classSearch.trim().toLocaleLowerCase();
    return classes.filter((entry) => {
      const matchesDay = !dayFilter || String(entry.day) === dayFilter;
      const matchesLevel = !levelFilter || entry.level === levelFilter;
      const searchable = [entry.title, nameOf(entry.teacherId), entry.room, entry.batch, entry.academicSession, entry.year, entry.section, DAYS[entry.day], programLevelLabel(entry.level)];
      return matchesDay && matchesLevel && (!query || searchable.some((value) => String(value ?? "").toLocaleLowerCase().includes(query)));
    }).sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  }, [classes, classSearch, dayFilter, levelFilter, teachers]);
  const pageCount = Math.max(1, Math.ceil(filteredClasses.length / pageSize));
  const visibleClasses = filteredClasses.slice((classPage - 1) * pageSize, classPage * pageSize);
  useEffect(() => { if (classPage > pageCount) setClassPage(pageCount); }, [classPage, pageCount]);

  function resetClassPage() { setClassPage(1); }

  if (view === "students") return <>
    <div className="page-header"><small>{department} বিভাগ</small><h1>শিক্ষার্থী পরিচালনা</h1><p>শিক্ষার্থী profile তৈরি, খোঁজা, সম্পাদনা ও মুছুন। বিভাগীয় প্রধান শুধু নিজের বিভাগের profile পরিচালনা করতে পারবেন।</p></div>
    <DepartmentStudents department={department}/>
    <BulkImportPanel role="department_head" department={department} onlyKind="students" onImported={onImported}/>
  </>;

  return <>
    <div className="page-header"><small>{department} বিভাগ</small><h1>ক্লাস রুটিন পরিচালনা</h1><p>নিজ বিভাগের ক্লাস যোগ, খোঁজা, সম্পাদনা, মুছে ফেলা বা একসঙ্গে import করুন।</p></div>
    <div className="department-workflow-guide"><div><small>কাজের সহজ ক্রম</small><h2>ক্লাস ও রুটিন পরিচালনা</h2></div><ol><li>শিক্ষক, দিন ও সময় বেছে ক্লাস যোগ করুন।</li><li>Search ও filter দিয়ে প্রয়োজনের ক্লাস খুঁজুন।</li><li>সময় সংঘর্ষ থাকলে সংরক্ষণের সময় কারণ দেখানো হবে।</li></ol></div>
    <div className="two-col">
      <section className="card"><div className="card-head"><div><small>নতুন ক্লাস</small><h2>বিভাগের রুটিনে যোগ করুন</h2></div><Plus size={20}/></div>
        <form className="data-form" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const f = new FormData(form); save("class", { ...Object.fromEntries(f), day: Number(f.get("day")) }, form); }}>
          <DepartmentAcademicFields courses={catalog?.courses ?? []} sessions={catalog?.sessions ?? []}/>
          <div className="form-row"><label>দিন<SearchableSelect name="day">{DAYS.map((day, index) => <option key={day} value={index}>{day}</option>)}</SearchableSelect></label><label>শিক্ষক<SearchableSelect name="teacherId" required><option value="">বাছুন</option>{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</SearchableSelect></label></div>
          <div className="form-row"><label>শুরু<input name="start" type="time" required/></label><label>শেষ<input name="end" type="time" required/></label></div>
          <div className="form-row"><label>সেকশন<input name="section" placeholder="A / B" maxLength={30} required/></label><label>কক্ষ<input name="room" required/></label></div>
          <p className="routine-collision-note">HSC-এর জন্য একাদশ বা দ্বাদশ বাছুন। একই সময়ে একই শিক্ষক বা কক্ষের ক্লাস থাকলে সংরক্ষণ হবে না।</p>
          <label>ধরন<SearchableSelect name="type"><option value="theory">সাধারণ ক্লাস</option><option value="lab">ল্যাব</option><option value="practical">প্র্যাকটিক্যাল</option></SearchableSelect></label>
          <button className="primary" disabled={!teachers.length || !catalog?.courses.length || !catalog.sessions.length}><Plus size={17}/> ক্লাস যোগ করুন</button>{!teachers.length && <p className="muted-text">এই বিভাগে শিক্ষক নেই। Admin-কে শিক্ষক প্রোফাইল যোগ করতে বলুন।</p>}{(!catalog?.courses.length || !catalog.sessions.length) && <p className="muted-text">ক্লাস যোগের আগে sidebar-এর “Course ও Session” থেকে অন্তত একটি Course ও Session তৈরি করুন।</p>}
        </form>
      </section>
      <section className="card"><div className="card-head"><div><small>খুঁজুন ও পরিচালনা করুন</small><h2>{department} বিভাগের ক্লাস</h2></div><Users size={20}/></div>
        <div className="department-class-controls">
          <label className="department-class-search"><span>ক্লাস, শিক্ষক, room বা batch</span><div className="department-class-search-box"><Search size={17}/><input type="search" value={classSearch} onChange={(event) => { setClassSearch(event.target.value); resetClassPage(); }} placeholder="নাম বা তথ্য লিখে খুঁজুন"/></div></label>
          <label><span>দিন</span><SearchableSelect value={dayFilter} onChange={(event) => { setDayFilter(event.target.value); resetClassPage(); }}><option value="">সব দিন</option>{DAYS.map((day, index) => <option value={index} key={day}>{day}</option>)}</SearchableSelect></label>
          <label><span>স্তর</span><SearchableSelect value={levelFilter} onChange={(event) => { setLevelFilter(event.target.value); resetClassPage(); }}><option value="">সব স্তর</option>{LEVELS.map((level) => <option value={level} key={level}>{level}</option>)}</SearchableSelect></label>
        </div>
        <p className="department-class-count">{new Intl.NumberFormat("bn-BD").format(filteredClasses.length)}টি ফল · মোট {new Intl.NumberFormat("bn-BD").format(classes.length)}টি ক্লাস</p>
        {visibleClasses.length ? visibleClasses.map((entry) => <div className="admin-row" key={entry.id}><span><strong>{entry.title}</strong><small>{DAYS[entry.day]} · {entry.start}–{entry.end} · {programLevelLabel(entry.level)} · {entry.academicSession ?? "সেশন নেই"} · {entry.year ?? "বর্ষ নেই"} · Section {entry.section ?? "—"} · {nameOf(entry.teacherId)} · {entry.room}</small></span><button className="edit-button" onClick={() => setEditing(entry)}>সম্পাদনা</button><button onClick={() => remove("class", entry.id)} aria-label="ক্লাস মুছুন"><Trash2 size={17}/></button></div>) : <p className="muted-text">{classes.length ? "এই filter-এ কোনো ক্লাস পাওয়া যায়নি।" : "এখনো ক্লাস যোগ করা হয়নি।"}</p>}
        {filteredClasses.length > pageSize && <div className="department-class-pagination"><button type="button" className="outline-button" disabled={classPage <= 1} onClick={() => setClassPage((page) => Math.max(1, page - 1))}>← আগের</button><span>{new Intl.NumberFormat("bn-BD").format(Math.min(classPage, pageCount))} / {new Intl.NumberFormat("bn-BD").format(pageCount)} পৃষ্ঠা</span><button type="button" className="outline-button" disabled={classPage >= pageCount} onClick={() => setClassPage((page) => Math.min(pageCount, page + 1))}>পরের →</button></div>}
      </section>
    </div>
    <BulkImportPanel role="department_head" department={department} onlyKind="classes" onImported={onImported}/>
    <LaterModules role="department_head" onOpen={onOperations}/>
    {editing && <EditRecord record={{ kind: "class", data: editing }} teachers={teachers} courses={catalog?.courses} sessions={catalog?.sessions} onClose={() => setEditing(null)} onSave={(_kind, id, data) => update("class", id, data)}/>}
  </>;
}

type ProgramType = "honours" | "degree_pass" | "masters";
const DEGREE_PROGRAMS = [{ value: "B.A.", label: "B.A. (Bachelor of Arts)" }, { value: "B.S.S.", label: "B.S.S. (Bachelor of Social Science)" }, { value: "B.Sc.", label: "B.Sc. (Bachelor of Science)" }, { value: "B.B.S.", label: "B.B.S. (Bachelor of Business Studies)" }];
const ACADEMIC_SESSIONS = Array.from({ length: 16 }, (_, index) => { const start = new Date().getFullYear() - index; return `${start}-${start + 1}`; });

function DepartmentStudents({ department }: { department: string }) {
  const [cursor, setCursor] = useState<string | undefined>();
  const [cursorHistory, setCursorHistory] = useState<(string | undefined)[]>([]);
  const [pageNumber, setPageNumber] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filterSessionInput, setFilterSessionInput] = useState("");
  const [filterSession, setFilterSession] = useState("");
  const [filterProgramType, setFilterProgramType] = useState("");
  const [filterProgram, setFilterProgram] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const [filterSectionInput, setFilterSectionInput] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = searchInput.trim();
      setSearch((current) => current === next ? current : next);
      setCursor(undefined); setCursorHistory([]); setPageNumber(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextSession = filterSessionInput.trim();
      const nextSection = filterSectionInput.trim();
      if (!nextSession || /^\d{4}-(?:\d{2}|\d{4})$/.test(nextSession)) {
        setFilterSession((current) => current === nextSession ? current : nextSession);
      }
      setFilterSection((current) => current === nextSection ? current : nextSection);
      setCursor(undefined); setCursorHistory([]); setPageNumber(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [filterSessionInput, filterSectionInput]);
  const { currentData: page, isFetching: loading, isError, error, refetch } = useGetStudentsQuery({
    cursor,
    q: search || undefined,
    academicSession: filterSession.trim() || undefined,
    programType: filterProgramType || undefined,
    program: filterProgram || undefined,
    year: filterYear || undefined,
    section: filterSection.trim() || undefined,
  });
  const students = page?.students ?? [];
  const invalidSessionFilter = !!filterSessionInput.trim() && !/^\d{4}-(?:\d{2}|\d{4})$/.test(filterSessionInput.trim());
  const nextCursor = page?.nextCursor ?? null;
  const [createStudent] = useCreateStudentMutation();
  const [updateStudent] = useUpdateStudentMutation();
  const [deleteStudent] = useDeleteStudentMutation();
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [programType, setProgramType] = useState<ProgramType>("honours");
  const [program, setProgram] = useState("Honours");
  const [year, setYear] = useState("১ম বর্ষ");
  const [subject, setSubject] = useState(department);
  const subjectOptions = programType === "degree_pass"
    ? DEGREE_PROGRAMS.map((item) => ({ value: item.value, label: item.label }))
    : [{ value: department, label: department }];
  const yearOptions = programType === "honours" ? ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ"] : programType === "degree_pass" ? ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ"] : ["১ম পর্ব", "শেষ বর্ষ"];

  function resetRosterPage() {
    setCursor(undefined); setCursorHistory([]); setPageNumber(1);
  }

  function changeFilter(setter: (value: string) => void, value: string) {
    setter(value);
    resetRosterPage();
  }

  function nextPage() {
    if (!nextCursor || loading) return;
    setCursorHistory((current) => [...current, cursor]);
    setCursor(nextCursor);
    setPageNumber((current) => current + 1);
  }

  function previousPage() {
    if (!cursorHistory.length || loading) return;
    setCursor(cursorHistory[cursorHistory.length - 1]);
    setCursorHistory((current) => current.slice(0, -1));
    setPageNumber((current) => Math.max(1, current - 1));
  }

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    try {
      await createStudent(Object.fromEntries(fields)).unwrap();
      setMessage("শিক্ষার্থী profile তৈরি হয়েছে। এখন session, roll ও registration number দিয়ে তথ্য খোঁজা যাবে।");
      form.reset(); setProgramType("honours"); setProgram("Honours"); setSubject(department); setYear("১ম বর্ষ");
      setCursor(undefined); setCursorHistory([]); setPageNumber(1);
    } catch (error) { setMessage(apiErrorMessage(error, "শিক্ষার্থী যোগ করা যায়নি")); }
  }

  async function saveStudent(id: string, data: object) {
    try {
      await updateStudent({ id, data }).unwrap();
      setMessage("শিক্ষার্থীর তথ্য আপডেট হয়েছে।");
      setEditingStudent(null);
      return true;
    } catch (error) {
      setMessage(apiErrorMessage(error, "শিক্ষার্থীর তথ্য আপডেট করা যায়নি"));
      return false;
    }
  }

  async function removeStudent(student: StudentRecord) {
    if (!await confirmWithToast(`${student.name}-এর শিক্ষার্থী profile মুছবেন?`)) return;
    try {
      await deleteStudent({ id: student.id }).unwrap();
      setMessage("শিক্ষার্থী profile মুছে ফেলা হয়েছে।");
      resetRosterPage();
    } catch (error) {
      setMessage(apiErrorMessage(error, "শিক্ষার্থী profile মুছে ফেলা যায়নি"));
    }
  }

  return <>
  <section className="card members-panel">
    <div className="card-head"><div><small>আলাদা role collection: students</small><h2>{department} বিভাগের শিক্ষার্থী যোগ</h2></div><Users size={20}/></div>
    <p className="muted-text">একজন করে যোগ করুন অথবা CSV / Excel দিয়ে একসঙ্গে profile import করুন। শিক্ষার্থীরা program, session, roll ও registration number দিয়ে নিজের profile, batch-এর routine এবং পরীক্ষার তথ্য খুঁজে দেখতে পারবে।</p>
    {message && <p className="notice" role="status">{message}</p>}
    <form className="data-form" onSubmit={add}>
      <label>শিক্ষার্থীর নাম<input name="name" required minLength={2}/></label>
      <div className="form-row"><label>কোর্স<SearchableSelect name="programType" value={programType} onChange={(event) => { const next = event.target.value as ProgramType; setProgramType(next); setProgram(next === "honours" ? "Honours" : next === "masters" ? "Masters" : DEGREE_PROGRAMS[0].value); setSubject(next === "degree_pass" ? DEGREE_PROGRAMS[0].value : department); setYear(next === "masters" ? "১ম পর্ব" : "১ম বর্ষ"); }}><option value="honours">৪ বছর মেয়াদি Honours</option><option value="degree_pass">৩ বছর মেয়াদি Degree Pass</option><option value="masters">Masters</option></SearchableSelect></label>
        <label>{programType === "degree_pass" ? "Degree programme" : "বিষয়"}<SearchableSelect name="subject" value={subject} onChange={(event) => { setSubject(event.target.value); if (programType === "degree_pass") setProgram(event.target.value); }} required>{subjectOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</SearchableSelect></label></div>
      <input type="hidden" name="program" value={programType === "honours" ? "Honours" : programType === "masters" ? "Masters" : program}/>
      <div className="form-row"><label>বর্ষ / পর্ব<SearchableSelect name="year" value={year} onChange={(event) => setYear(event.target.value)}>{yearOptions.map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label><label>Academic session<SearchableSelect name="academicSession" required>{ACADEMIC_SESSIONS.map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label></div>
      <div className="form-row"><label>সেকশন<input name="section" placeholder="A / B" maxLength={30} required/></label><label>Registration number<input name="registrationNumber" required minLength={4}/></label></div><label>Exam roll / কলেজ রোল<input name="roll" required/></label>
      <button className="primary"><UserPlus size={16}/> শিক্ষার্থী profile তৈরি</button>
    </form>
    <div className="card-head"><div><small>বিভাগের roster</small><h2>শিক্ষার্থী তালিকা</h2></div></div>
    <div className="student-roster-filters" aria-label="শিক্ষার্থী খুঁজুন ও filter করুন">
      <label className="student-roster-search"><span>নাম, Registration number বা Roll</span><div><Search size={17}/><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="নাম / registration / roll" aria-label="নাম, registration number বা roll দিয়ে খুঁজুন"/></div></label>
      <label><span>Academic session</span><input value={filterSessionInput} onChange={(event) => setFilterSessionInput(event.target.value)} placeholder="যেমন 2024-25" inputMode="numeric" aria-invalid={invalidSessionFilter}/>{invalidSessionFilter && <small className="student-filter-hint">সেশন 2024-25 আকারে লিখুন।</small>}</label>
      <label><span>প্রোগ্রাম</span><SearchableSelect value={filterProgramType} onChange={(event) => changeFilter(setFilterProgramType, event.target.value)}><option value="">সব প্রোগ্রাম</option><option value="honours">Honours</option><option value="degree_pass">Degree Pass</option><option value="masters">Masters</option></SearchableSelect></label>
      <label><span>কোর্স / programme</span><SearchableSelect value={filterProgram} onChange={(event) => changeFilter(setFilterProgram, event.target.value)}><option value="">সব কোর্স</option><option value="Honours">Honours</option><option value="Masters">Masters</option>{DEGREE_PROGRAMS.map((item) => <option key={item.value} value={item.value}>{item.value}</option>)}</SearchableSelect></label>
      <label><span>বর্ষ / পর্ব</span><SearchableSelect value={filterYear} onChange={(event) => changeFilter(setFilterYear, event.target.value)}><option value="">সব বর্ষ</option>{["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ", "১ম পর্ব", "শেষ বর্ষ"].map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label>
      <label><span>Section</span><input value={filterSectionInput} onChange={(event) => setFilterSectionInput(event.target.value)} placeholder="যেমন A" maxLength={30}/></label>
    </div>
    <div className="student-roster-summary" aria-live="polite"><strong>{page ? `মোট ${new Intl.NumberFormat("bn-BD").format(page.totalCount)} জন` : loading ? "মোট সংখ্যা গণনা হচ্ছে…" : "মোট —"}</strong><span>{loading ? "তালিকা হালনাগাদ হচ্ছে…" : `${new Intl.NumberFormat("bn-BD").format(students.length)} জন এই পাতায়`}</span></div>
    {isError && <div className="student-roster-error" role="alert"><AlertCircle size={18}/><span>{apiErrorMessage(error, "শিক্ষার্থী তালিকা আনা যায়নি")}</span><button type="button" className="outline-button" onClick={() => void refetch()} disabled={loading}><RefreshCw size={15}/> আবার চেষ্টা</button></div>}
    {loading && !page && <p className="student-roster-state" role="status">শিক্ষার্থী তালিকা লোড হচ্ছে…</p>}
    {!loading && !isError && !students.length && <div className="student-roster-state"><strong>{page?.totalCount ? "এই filter-এ কোনো শিক্ষার্থী পাওয়া যায়নি" : "এখনো কোনো শিক্ষার্থী যুক্ত হয়নি"}</strong><span>{page?.totalCount ? "অন্য নাম, session বা filter দিয়ে খুঁজুন।" : "ফর্মে একজন যোগ করুন অথবা CSV / Excel দিয়ে একসঙ্গে import করুন।"}</span></div>}
    <div className="student-roster-list" aria-busy={loading}>
      {students.map((student) => <div className="admin-row student-roster-row" key={student.id}><span><strong>{student.name}</strong><small>{student.isDemo ? "নমুনা profile" : "Lookup চালু"} · Reg: {student.registrationNumber} · {student.academicSession} · {student.year} · Section {student.section || "—"} · Roll {student.roll}</small></span><span className={`badge ${student.isDemo ? "orange" : "green"}`}>{student.subject} · {student.batch}</span><div className="student-crud-actions"><button type="button" className="edit-button" onClick={() => setEditingStudent(student)}><Pencil size={15}/> সম্পাদনা</button><button type="button" className="student-delete-button" onClick={() => void removeStudent(student)} aria-label={`${student.name} মুছুন`}><Trash2 size={16}/></button></div></div>)}
    </div>
    {page?.totalCount ? <div className="student-pagination" aria-label="শিক্ষার্থী তালিকার পৃষ্ঠা">
      <button type="button" className="outline-button" disabled={loading || pageNumber <= 1} onClick={previousPage}>আগের ৫০ জন</button>
      <span>পৃষ্ঠা {new Intl.NumberFormat("bn-BD").format(pageNumber)} · মোট {new Intl.NumberFormat("bn-BD").format(page.totalCount)} জন</span>
      <button type="button" className="outline-button" disabled={loading || !nextCursor} onClick={nextPage}>পরের ৫০ জন</button>
    </div> : null}
  </section>
  {editingStudent && <StudentEditor student={editingStudent} department={department} onClose={() => setEditingStudent(null)} onSave={saveStudent}/>}
  </>;
}

function StudentEditor({ student, department, onClose, onSave }: { student: StudentRecord; department: string; onClose: () => void; onSave: (id: string, data: object) => Promise<boolean> }) {
  const [programType, setProgramType] = useState<ProgramType>(student.programType as ProgramType);
  const [program, setProgram] = useState(student.program);
  const [year, setYear] = useState(student.year);
  const [subject, setSubject] = useState(student.subject);
  const [saving, setSaving] = useState(false);
  const subjectOptions = programType === "degree_pass" ? DEGREE_PROGRAMS.map((item) => ({ value: item.value, label: item.label })) : [{ value: department, label: department }];
  const yearOptions = programType === "honours" ? ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ", "৪র্থ বর্ষ"] : programType === "degree_pass" ? ["১ম বর্ষ", "২য় বর্ষ", "৩য় বর্ষ"] : ["১ম পর্ব", "শেষ বর্ষ"];
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true);
    const fields = new FormData(event.currentTarget);
    const ok = await onSave(student.id, { ...Object.fromEntries(fields), program, programType, subject, year });
    setSaving(false); if (ok) onClose();
  }
  return <div className="modal-backdrop" onClick={onClose}><section className="modal student-edit-modal" onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" onClick={onClose} aria-label="বন্ধ"><X size={20}/></button><small className="student-edit-kicker">শিক্ষার্থী profile</small><h2>তথ্য সম্পাদনা</h2><p>{student.name}-এর তথ্য বদলে সংরক্ষণ করুন। Registration number ও session অন্য profile-এর সঙ্গে মিলে গেলে সংরক্ষণ হবে না।</p><form className="data-form" onSubmit={submit}>
    <label>শিক্ষার্থীর নাম<input name="name" defaultValue={student.name} required minLength={2}/></label>
    <div className="form-row"><label>কোর্স<SearchableSelect value={programType} onChange={(event) => { const next = event.target.value as ProgramType; setProgramType(next); setProgram(next === "honours" ? "Honours" : next === "masters" ? "Masters" : DEGREE_PROGRAMS[0].value); setSubject(next === "degree_pass" ? DEGREE_PROGRAMS[0].value : department); setYear(next === "masters" ? "১ম পর্ব" : "১ম বর্ষ"); }}><option value="honours">Honours</option><option value="degree_pass">Degree Pass</option><option value="masters">Masters</option></SearchableSelect></label><label>{programType === "degree_pass" ? "Degree programme" : "বিষয়"}<SearchableSelect value={subject} onChange={(event) => { setSubject(event.target.value); if (programType === "degree_pass") setProgram(event.target.value); }}>{subjectOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</SearchableSelect></label></div>
    <div className="form-row"><label>বর্ষ / পর্ব<SearchableSelect value={year} onChange={(event) => setYear(event.target.value)}>{yearOptions.map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label><label>Academic session<input name="academicSession" defaultValue={student.academicSession} pattern="\d{4}-(\d{2}|\d{4})" required/></label></div>
    <div className="form-row"><label>সেকশন<input name="section" defaultValue={student.section} maxLength={30} required/></label><label>Registration number<input name="registrationNumber" defaultValue={student.registrationNumber} required minLength={4}/></label></div>
    <label>Exam roll / কলেজ রোল<input name="roll" defaultValue={student.roll} required/></label>
    <div className="student-editor-actions"><button type="button" className="outline-button" onClick={onClose}>বাতিল</button><button type="submit" className="primary" disabled={saving}>{saving ? "সংরক্ষণ হচ্ছে…" : "পরিবর্তন সংরক্ষণ"}</button></div>
  </form></section></div>;
}
