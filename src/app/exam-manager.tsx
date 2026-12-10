"use client";

import SearchableSelect from "./searchable-select";
import { confirmWithToast, notifyError, notifySuccess } from "@/lib/toast-notifications";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ClipboardList, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import ExamResultsManager from "./exam-results-manager";
import { apiErrorMessage, useDeleteOperationMutation, useGetDepartmentCatalogQuery, useSaveOperationMutation, useUpdateOperationMutation, type DepartmentCatalog, type DepartmentCourse, type ExamRecord } from "@/lib/store/api";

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
const levelName: Record<ProgramType, string> = { honours: "অনার্স", degree_pass: "ডিগ্রি", masters: "মাস্টার্স" };
const currentSession = `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
const emptyCourses: DepartmentCourse[] = [];
const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);
const isHscExam = (exam: ExamRecord) => exam.programType === "hsc" && (exam.level === "একাদশ" || exam.level === "দ্বাদশ") && exam.year === exam.level;

export default function ExamManager({ exams, role, department, departments, pin, printSheet, onChanged, onError }: { exams: ExamRecord[]; role: string; department: string; departments: string[]; pin: string; printSheet: (exam: ExamRecord) => void; onChanged: () => void; onError: (message: string) => void }) {
  const [editing, setEditing] = useState<ExamRecord | null>(null);
  const [selectedResults, setSelectedResults] = useState<ExamRecord | null>(null);
  const [createOperation, { isLoading: creating }] = useSaveOperationMutation();
  const [updateOperation] = useUpdateOperationMutation();
  const [deleteOperation] = useDeleteOperationMutation();
  const { data: catalog } = useGetDepartmentCatalogQuery(undefined, { skip: role !== "department_head" });
  const canEdit = role === "department_head";

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    try {
      if (editing) await updateOperation({ kind: "exam", id: editing.id, data, pin }).unwrap();
      else await createOperation({ kind: "exam", data, pin }).unwrap();
      notifySuccess("পরীক্ষার তথ্য সংরক্ষিত হয়েছে");
      setEditing(null);
      form.reset();
      onChanged();
    } catch (error) { const message = apiErrorMessage(error, "পরীক্ষার তথ্য সংরক্ষণ করা যায়নি"); if (typeof error === "object" && error !== null && "status" in error && error.status === 409) notifyError(message); else onError(message); }
  }

  async function saveBatch(items: object[]) {
    try {
      await createOperation({ kind: "exam-batch", data: { items }, pin }).unwrap();
      notifySuccess(`${items.length}টি course-এর পরীক্ষার রুটিন তৈরি হয়েছে`);
      onChanged();
      return true;
    } catch (error) {
      const message = apiErrorMessage(error, "একসঙ্গে course-এর রুটিন তৈরি করা যায়নি");
      if (typeof error === "object" && error !== null && "status" in error && error.status === 409) notifyError(message);
      else onError(message);
      return false;
    }
  }

  async function remove(exam: ExamRecord) {
    if (!await confirmWithToast("পরীক্ষাটি মুছবেন? অপ্রকাশিত নম্বর থাকলে সেগুলোও মুছে যাবে। প্রকাশিত ফল মুছতে আগে ফল প্রকাশ বাতিল করুন।")) return;
    try {
      await deleteOperation({ kind: "exam", id: exam.id, pin }).unwrap();
      if (selectedResults?.id === exam.id) setSelectedResults(null);
      onChanged();
    } catch (error) { const message = apiErrorMessage(error, "পরীক্ষাটি মুছতে পারেনি"); if (typeof error === "object" && error !== null && "status" in error && error.status === 409) notifyError(message); else onError(message); }
  }

  return <>
    <div className="two-col">
      <section className="card">
        <div className="card-head"><div><small>পরীক্ষার রুটিন</small><h2>{role === "admin" ? "HSC পরীক্ষার রুটিন" : "ইনকোর্স পরীক্ষা"}</h2></div><CalendarDays size={20}/></div>
        {exams.length ? exams.map((exam) => <div className="exam-row" key={exam.id}>
          <div className="exam-summary"><strong>{exam.courseName ? `${exam.courseCode ? `${exam.courseCode} · ` : ""}${exam.courseName}` : exam.title}</strong><p>{exam.courseName ? `${exam.title} · ` : ""}{exam.department && `${exam.department} · `}{exam.level} · {exam.batch} · {exam.academicSession ?? "সেশন যোগ হয়নি"} · {exam.date} · {exam.start}–{exam.end} · {exam.room}</p>
            {exam.resultsPublishedAt && <span className="badge green">ফল প্রকাশিত</span>}
          </div>
          {(canEdit || isHscExam(exam)) && <div className="exam-actions">
            <button className="outline-button" onClick={() => printSheet(exam)}><Printer size={16}/> উপস্থিতিপত্র</button>
            {canEdit && <button className={`outline-button ${selectedResults?.id === exam.id ? "selected" : ""}`} onClick={() => { setSelectedResults(exam); setEditing(null); }}><ClipboardList size={16}/> নম্বর ও ফলাফল</button>}
            {(canEdit || isHscExam(exam)) && <button className="outline-button" onClick={() => { setEditing(exam); setSelectedResults(null); }} aria-label="পরীক্ষা সম্পাদনা"><Pencil size={16}/></button>}
            {(canEdit || isHscExam(exam)) && <button className="outline-button danger" onClick={() => void remove(exam)} aria-label="পরীক্ষা মুছুন"><Trash2 size={16}/></button>}
          </div>}
        </div>) : <p className="muted-text">এখনো পরীক্ষার সময়সূচি যোগ করা হয়নি।</p>}
        <button className="outline-button" onClick={() => window.print()}><Printer size={16}/> পরীক্ষার রুটিন প্রিন্ট</button>
      </section>
      <section className="card">
        <div className="card-head"><div><small>{role === "department_head" ? department : "HSC"}</small><h2>{editing ? "পরীক্ষার রুটিন সম্পাদনা" : role === "admin" ? "HSC পরীক্ষার রুটিন তৈরি" : "একসঙ্গে একাধিক course-এর রুটিন"}</h2></div><Plus size={20}/></div>
        {role === "admin" ? <HscExamForm key={editing?.id ?? "new-hsc"} exam={editing} onSubmit={save} onCancel={() => setEditing(null)}/> : canEdit && !editing ? <DepartmentExamBatchForm catalog={catalog} department={department} saving={creating} onSave={saveBatch}/> : canEdit ? <ExamForm key={`${editing?.id ?? "new"}-${catalog?.courses.length ?? 0}-${catalog?.sessions.length ?? 0}`} exam={editing} role={role} department={department} departments={departments} catalog={catalog} onSubmit={save} onCancel={() => setEditing(null)}/> : <p className="muted-text">শুধু বিভাগীয় প্রধান নিজের বিভাগের পরীক্ষার রুটিন পরিচালনা করতে পারবেন।</p>}
      </section>
    </div>
    {selectedResults && role === "department_head" && <ExamResultsManager key={selectedResults.id} examId={selectedResults.id} pin={pin} onClose={() => setSelectedResults(null)}/>}
  </>;
}

function HscExamForm({ exam, onSubmit, onCancel }: { exam: ExamRecord | null; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  const [year, setYear] = useState<"একাদশ" | "দ্বাদশ">(exam?.year === "দ্বাদশ" ? "দ্বাদশ" : "একাদশ");
  const [session, setSession] = useState(exam?.academicSession ?? currentSession);
  const batch = `HSC ${session}`;
  return <form className="data-form" onSubmit={onSubmit}>
    <label>পরীক্ষার নাম<input name="title" defaultValue={exam?.title} required placeholder="যেমন: বাংলা ১ম পত্র"/></label>
    <div className="form-row"><label>HSC বর্ষ<SearchableSelect value={year} onChange={(event) => setYear(event.target.value as "একাদশ" | "দ্বাদশ")}><option value="একাদশ">একাদশ</option><option value="দ্বাদশ">দ্বাদশ</option></SearchableSelect></label><label>Academic session<input name="academicSession" value={session} onChange={(event) => setSession(event.target.value)} pattern="\d{4}-(\d{2}|\d{4})" required/></label></div>
    <input type="hidden" name="department" value="HSC"/><input type="hidden" name="programType" value="hsc"/><input type="hidden" name="program" value="HSC"/>
    <input type="hidden" name="level" value={year}/><input type="hidden" name="year" value={year}/><input type="hidden" name="batch" value={batch}/><input type="hidden" name="section" value="সকল"/>
    <input type="hidden" name="totalMarks" value="100"/><input type="hidden" name="passMarks" value="33"/>
    <label>পরীক্ষার তারিখ<input name="date" type="date" defaultValue={exam?.date} required/></label>
    <div className="form-row"><label>শুরু<input name="start" type="time" defaultValue={exam?.start} required/></label><label>শেষ<input name="end" type="time" defaultValue={exam?.end} required/></label></div>
    <label>কক্ষ<input name="room" defaultValue={exam?.room} required/></label>
    <button className="primary"><Plus size={17}/>{exam ? "পরিবর্তন সংরক্ষণ" : "পরীক্ষার রুটিন যোগ"}</button>
    {exam && <button type="button" className="outline-button" onClick={onCancel}>বাতিল</button>}
  </form>;
}

type CourseScheduleRow = { courseId: string; date: string; start: string; end: string; room: string };

function weekdayLabel(date: string) {
  return date ? new Intl.DateTimeFormat("bn-BD", { weekday: "long", timeZone: "Asia/Dhaka" }).format(new Date(`${date}T12:00:00+06:00`)) : "তারিখ দিলে বার দেখা যাবে";
}

function DepartmentExamBatchForm({ catalog, department, saving, onSave }: { catalog?: DepartmentCatalog; department: string; saving: boolean; onSave: (items: object[]) => Promise<boolean> }) {
  const [programType, setProgramType] = useState<ProgramType>(catalog?.courses[0]?.programType ?? "honours");
  const [program, setProgram] = useState(catalog?.courses[0]?.program ?? "");
  const [year, setYear] = useState(catalog?.courses[0]?.year ?? "");
  const [session, setSession] = useState(catalog?.sessions[0]?.session ?? "");
  const [title, setTitle] = useState("ইনকোর্স পরীক্ষা");
  const [section, setSection] = useState("সকল");
  const [totalMarks, setTotalMarks] = useState("100");
  const [passMarks, setPassMarks] = useState("33");
  const [courseSearch, setCourseSearch] = useState("");
  const [rows, setRows] = useState<CourseScheduleRow[]>([]);
  const [defaultDate, setDefaultDate] = useState("");
  const [defaultStart, setDefaultStart] = useState("10:00");
  const [defaultEnd, setDefaultEnd] = useState("11:00");
  const [defaultRoom, setDefaultRoom] = useState("");
  const [message, setMessage] = useState("");
  const courses = catalog?.courses ?? emptyCourses;
  const programTypes = useMemo(() => [...new Set(courses.map((course) => course.programType))], [courses]);
  const programsForType = useMemo(() => [...new Set(courses.filter((course) => course.programType === programType).map((course) => course.program))], [courses, programType]);
  const yearsForProgram = useMemo(() => [...new Set(courses.filter((course) => course.programType === programType && course.program === program).map((course) => course.year))], [courses, program, programType]);
  const visibleCourses = courses.filter((course) => course.programType === programType && course.program === program && course.year === year && `${course.courseCode ?? ""} ${course.name}`.toLocaleLowerCase().includes(courseSearch.trim().toLocaleLowerCase()));
  const selectedIds = new Set(rows.map((row) => row.courseId));
  const identityLocked = rows.length > 0;
  const noCatalog = !catalog?.courses.length || !catalog.sessions.length;

  useEffect(() => {
    if (courses.length && !courses.some((course) => course.programType === programType)) {
      const first = courses[0];
      setProgramType(first.programType); setProgram(first.program); setYear(first.year);
    }
    if (programTypes.length && !programTypes.includes(programType)) setProgramType(programTypes[0]);
    if (programsForType.length && !programsForType.includes(program)) setProgram(programsForType[0]);
    if (yearsForProgram.length && !yearsForProgram.includes(year)) setYear(yearsForProgram[0]);
    if (catalog?.sessions.length && !catalog.sessions.some((item) => item.session === session)) setSession(catalog.sessions[0].session);
  }, [catalog, courses, program, programType, programTypes, programsForType, session, year, yearsForProgram]);

  function changeProgramType(next: ProgramType) {
    const first = courses.find((course) => course.programType === next);
    setProgramType(next); setProgram(first?.program ?? ""); setYear(first?.year ?? "");
  }

  function toggleCourse(course: DepartmentCourse, checked: boolean) {
    setRows((current) => checked
      ? [...current, { courseId: course.id, date: defaultDate, start: defaultStart, end: defaultEnd, room: defaultRoom }]
      : current.filter((row) => row.courseId !== course.id));
  }

  function updateRow(courseId: string, field: keyof Omit<CourseScheduleRow, "courseId">, value: string) {
    setRows((current) => current.map((row) => row.courseId === courseId ? { ...row, [field]: value } : row));
  }

  function applyCommonSchedule() {
    setRows((current) => current.map((row) => ({ ...row, date: defaultDate || row.date, start: defaultStart, end: defaultEnd, room: defaultRoom || row.room })));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    if (!rows.length) { setMessage("আগে এক বা একাধিক course বাছুন।"); return; }
    if (Number(passMarks) > Number(totalMarks)) { setMessage("পাশ নম্বর পূর্ণ নম্বরের বেশি হতে পারবে না।"); return; }
    const invalidRow = rows.find((row) => !courses.some((course) => course.id === row.courseId) || row.start >= row.end);
    if (invalidRow) { setMessage("প্রতিটি course-এর শুরু ও শেষের সময় ঠিক আছে কি না দেখুন।"); return; }
    const items = rows.map((row) => {
      const course = courses.find((item) => item.id === row.courseId)!;
      return {
        title, department, level: course.level, batch: `${course.level} ${course.year}`,
        programType: course.programType, program: course.program, courseId: course.id,
        courseCode: course.courseCode ?? "", courseName: course.name,
        academicSession: session, year: course.year, section,
        totalMarks: Number(totalMarks), passMarks: Number(passMarks),
        date: row.date, start: row.start, end: row.end, room: row.room,
      };
    });
    if (await onSave(items)) setRows([]);
  }

  return <form className="data-form exam-batch-form" onSubmit={submit}>
    <p className="muted-text">একই পরীক্ষার একাধিক course বাছুন। প্রতিটি course-এর date আলাদা করে দিন; সবগুলো একসঙ্গে যাচাই করে save হবে।</p>
    {noCatalog && <p className="student-roster-error">আগে “Course ও Session” থেকে অন্তত একটি course এবং Academic Session তৈরি করুন।</p>}
    <label>পরীক্ষার নাম<input value={title} onChange={(event) => setTitle(event.target.value)} required minLength={2} maxLength={120} placeholder="যেমন: ইনকোর্স পরীক্ষা"/></label>
    <div className="form-row">
      <label>প্রোগ্রাম<SearchableSelect value={programType} disabled={identityLocked || !programTypes.length} onChange={(event) => changeProgramType(event.target.value as ProgramType)}>{programTypes.map((item) => <option key={item} value={item}>{item === "degree_pass" ? "Degree Pass" : item === "masters" ? "Masters" : "Honours"}</option>)}</SearchableSelect></label>
      <label>প্রোগ্রাম / গ্রুপ<SearchableSelect value={program} disabled={identityLocked || !programsForType.length} onChange={(event) => { setProgram(event.target.value); setYear(courses.find((course) => course.programType === programType && course.program === event.target.value)?.year ?? ""); }}>{programsForType.map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label>
    </div>
    <div className="form-row">
      <label>বর্ষ / পর্ব<SearchableSelect value={year} disabled={identityLocked || !yearsForProgram.length} onChange={(event) => setYear(event.target.value)}>{yearsForProgram.map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label>
      <label>Academic session<SearchableSelect value={session} onChange={(event) => setSession(event.target.value)} required disabled={!catalog?.sessions.length}><option value="">Session বাছুন</option>{catalog?.sessions.map((item) => <option value={item.session} key={item.id}>{item.session}</option>)}</SearchableSelect></label>
    </div>
    <div className="form-row">
      <label>Section<input value={section} onChange={(event) => setSection(event.target.value)} required maxLength={30} placeholder="সকল / A / B"/></label>
      <div className="form-row exam-batch-marks"><label>পূর্ণ নম্বর<input type="number" min="1" max="10000" value={totalMarks} onChange={(event) => setTotalMarks(event.target.value)} required/></label><label>পাশ নম্বর<input type="number" min="0" max="10000" value={passMarks} onChange={(event) => setPassMarks(event.target.value)} required/></label></div>
    </div>
    <section className="exam-batch-course-picker">
      <div className="exam-batch-picker-heading"><div><strong>Course বাছুন</strong><small>একই বর্ষের একাধিক course-এ টিক দিন</small></div><span className="badge blue">{bn(rows.length)}টি বাছা</span></div>
      <input type="search" value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} placeholder="Course code বা নাম লিখে খুঁজুন" aria-label="Course খুঁজুন"/>
      <div className="exam-batch-course-list">
        {visibleCourses.length ? visibleCourses.map((course) => <label className="exam-batch-course-option" key={course.id}><input type="checkbox" checked={selectedIds.has(course.id)} onChange={(event) => toggleCourse(course, event.target.checked)} disabled={noCatalog}/><span><strong>{course.courseCode ? `${course.courseCode} · ` : ""}{course.name}</strong><small>{course.program} · {course.year}</small></span></label>) : <p className="muted-text">এই বর্ষে course নেই বা খোঁজার শব্দের সঙ্গে মেলেনি।</p>}
      </div>
      {identityLocked && <small className="muted-text">বর্ষ বা প্রোগ্রাম বদলাতে আগে বাছা course-গুলো সরান।</small>}
    </section>
    {rows.length > 0 && <>
      <section className="exam-batch-common-schedule">
        <div><strong>দ্রুত schedule বসান</strong><small>এখানকার date/time/room বাছা সব course-এ বসবে; পরে প্রতিটি row আলাদা করে বদলানো যাবে।</small></div>
        <label>সবার date<input type="date" value={defaultDate} onChange={(event) => setDefaultDate(event.target.value)}/></label>
        <div className="form-row"><label>শুরু<input type="time" value={defaultStart} onChange={(event) => setDefaultStart(event.target.value)} required/></label><label>শেষ<input type="time" value={defaultEnd} onChange={(event) => setDefaultEnd(event.target.value)} required/></label></div>
        <label>কক্ষ<input value={defaultRoom} onChange={(event) => setDefaultRoom(event.target.value)} placeholder="যেমন: ২০১"/></label>
        <button type="button" className="outline-button" onClick={applyCommonSchedule}>সব course-এ বসান</button>
      </section>
      <div className="exam-batch-schedules"><div className="exam-batch-picker-heading"><div><strong>Course অনুযায়ী তারিখ ও সময়</strong><small>প্রতিটি row-তে date ঠিক করুন</small></div><span>{bn(rows.length)}টি row</span></div>
        {rows.map((row, index) => {
          const course = courses.find((item) => item.id === row.courseId);
          if (!course) return null;
          return <article className="exam-batch-schedule-row" key={row.courseId}>
            <div className="exam-batch-row-heading"><span><strong>{bn(index + 1)}. {course.courseCode ? `${course.courseCode} · ` : ""}{course.name}</strong><small>{weekdayLabel(row.date)}</small></span><button type="button" className="outline-button" onClick={() => toggleCourse(course, false)}>সরান</button></div>
            <div className="form-row"><label>পরীক্ষার তারিখ<input type="date" value={row.date} onChange={(event) => updateRow(row.courseId, "date", event.target.value)} required/></label><label>শুরু<input type="time" value={row.start} onChange={(event) => updateRow(row.courseId, "start", event.target.value)} required/></label><label>শেষ<input type="time" value={row.end} onChange={(event) => updateRow(row.courseId, "end", event.target.value)} required/></label></div>
            <label>কক্ষ<input value={row.room} onChange={(event) => updateRow(row.courseId, "room", event.target.value)} required placeholder="যেমন: ২০১"/></label>
          </article>;
        })}
      </div>
    </>}
    {message && <p className="student-roster-error" role="alert">{message}</p>}
    <button className="primary" disabled={saving || noCatalog || !rows.length}><Plus size={17}/>{saving ? "রুটিন তৈরি হচ্ছে…" : `${bn(rows.length)}টি course-এর রুটিন তৈরি`}</button>
  </form>;
}

function ExamForm({ exam, role, department, departments, catalog, onSubmit, onCancel }: { exam: ExamRecord | null; role: string; department: string; departments: string[]; catalog?: DepartmentCatalog; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void; onCancel: () => void }) {
  const legacyLevel = `${exam?.level ?? ""} ${exam?.batch ?? ""}`.toLocaleLowerCase();
  const initialType: ProgramType = exam?.programType === "degree_pass" || exam?.programType === "masters" ? exam.programType
    : legacyLevel.includes("ডিগ্রি") || legacyLevel.includes("degree") ? "degree_pass"
      : legacyLevel.includes("মাস্টার্স") || legacyLevel.includes("master") ? "masters" : "honours";
  const [programType, setProgramType] = useState<ProgramType>(initialType);
  const [program, setProgram] = useState(exam?.program && programs[initialType].some((item) => item.value === exam.program) ? exam.program : programs[initialType][0].value);
  const inferredYear = exam?.year && years[initialType].includes(exam.year) ? exam.year : years[initialType].find((item) => exam?.batch?.endsWith(item));
  const [year, setYear] = useState(inferredYear ?? years[initialType][0]);
  const [courseId, setCourseId] = useState(exam?.courseId ?? "");
  const [session, setSession] = useState(exam?.academicSession ?? "");
  const selectedCourse = catalog?.courses.find((item) => item.id === courseId) ?? catalog?.courses.find((item) => item.programType === exam?.programType && item.program === exam?.program && item.year === exam?.year) ?? catalog?.courses[0];
  useEffect(() => {
    if (!catalog) return;
    if (!catalog.courses.some((item) => item.id === courseId)) setCourseId(catalog.courses[0]?.id ?? "");
    if (!catalog.sessions.some((item) => item.session === session)) setSession(catalog.sessions[0]?.session ?? "");
  }, [catalog, courseId, session]);

  function changeType(value: ProgramType) {
    setProgramType(value);
    setProgram(programs[value][0].value);
    setYear(years[value][0]);
  }

  const level = role === "department_head" ? selectedCourse?.level ?? "" : levelName[programType];
  const formYear = role === "department_head" ? selectedCourse?.year ?? "" : year;
  const batch = role === "department_head" ? (selectedCourse ? `${selectedCourse.level} ${selectedCourse.year}` : "") : `${level} ${formYear}`;
  const noCatalog = role === "department_head" && (!catalog?.courses.length || !catalog.sessions.length);
  return <form className="data-form" onSubmit={onSubmit}>
    <label>পরীক্ষার নাম<input name="title" defaultValue={exam?.title} required placeholder="যেমন: ১ম ইনকোর্স পরীক্ষা"/></label>
    {role === "department_head" && <>
      <label>বর্ষভিত্তিক Course<SearchableSelect name="courseId" value={selectedCourse?.id ?? ""} onChange={(event) => setCourseId(event.target.value)} required disabled={!catalog?.courses.length}><option value="">{catalog?.courses.length ? "Course বাছুন" : "আগে Course তৈরি করুন"}</option>{catalog?.courses.map((item) => <option key={item.id} value={item.id}>{item.year} · {item.name} · {item.program}</option>)}</SearchableSelect></label>
      <input type="hidden" name="programType" value={selectedCourse?.programType ?? ""}/>
      <input type="hidden" name="program" value={selectedCourse?.program ?? ""}/>
      <input type="hidden" name="year" value={selectedCourse?.year ?? ""}/>
      <input type="hidden" name="level" value={selectedCourse?.level ?? ""}/>
      <input type="hidden" name="batch" value={selectedCourse ? `${selectedCourse.level} ${selectedCourse.year}` : ""}/>
      <input type="hidden" name="courseName" value={selectedCourse?.name ?? ""}/>
      <input type="hidden" name="courseCode" value={selectedCourse?.courseCode ?? ""}/>
    </>}
    {role === "department_head" ? <input type="hidden" name="department" value={department}/> : <label>বিভাগ<input list="exam-departments" name="department" defaultValue={exam?.department} required/><datalist id="exam-departments">{[...new Set(departments)].map((item) => <option key={item} value={item}/>)}</datalist></label>}
    {role !== "department_head" && <div className="form-row">
      <label>প্রোগ্রাম<SearchableSelect value={programType} name="programType" onChange={(event) => changeType(event.target.value as ProgramType)}><option value="honours">Honours</option><option value="degree_pass">Degree Pass</option><option value="masters">Masters</option></SearchableSelect></label>
      <label>কোর্স / programme<SearchableSelect name="program" value={program} onChange={(event) => setProgram(event.target.value)}>{programs[programType].map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</SearchableSelect></label>
    </div>}
    <div className="form-row">
      {role === "department_head" ? <label>Academic Session<SearchableSelect name="academicSession" value={session} onChange={(event) => setSession(event.target.value)} required disabled={!catalog?.sessions.length}><option value="">{catalog?.sessions.length ? "Session বাছুন" : "আগে Academic Session তৈরি করুন"}</option>{catalog?.sessions.map((item) => <option key={item.id} value={item.session}>{item.session}</option>)}</SearchableSelect></label> : <label>Academic session<input name="academicSession" defaultValue={exam?.academicSession ?? currentSession} pattern="\d{4}-(\d{2}|\d{4})" placeholder="2025-26" required/></label>}
      {role !== "department_head" && <label>বর্ষ / পর্ব<SearchableSelect name="year" value={year} onChange={(event) => setYear(event.target.value)}>{years[programType].map((item) => <option key={item}>{item}</option>)}</SearchableSelect></label>}
      {role === "department_head" && <label>বর্ষ<input value={formYear} readOnly aria-label="নির্বাচিত Course-এর বর্ষ"/></label>}
    </div>
    <div className="form-row"><label>Section<input name="section" defaultValue={exam?.section} placeholder="A / B" maxLength={30} required/></label><label>ব্যাচ<input value={batch} readOnly aria-label="নির্বাচিত বর্ষ অনুযায়ী batch"/></label></div>
    <input type="hidden" name="level" value={level}/><input type="hidden" name="batch" value={batch}/>
    <div className="form-row"><label>পূর্ণ নম্বর<input name="totalMarks" type="number" min="1" max="10000" step="0.01" defaultValue={exam?.totalMarks} required/></label><label>পাশ নম্বর<input name="passMarks" type="number" min="0" max="10000" step="0.01" defaultValue={exam?.passMarks} required/></label></div>
    <label>পরীক্ষার তারিখ<input name="date" type="date" defaultValue={exam?.date} required/></label>
    <div className="form-row"><label>শুরু<input name="start" type="time" defaultValue={exam?.start} required/></label><label>শেষ<input name="end" type="time" defaultValue={exam?.end} required/></label></div>
    <label>কক্ষ<input name="room" defaultValue={exam?.room} required/></label>
    {noCatalog && <p className="muted-text">পরীক্ষা তৈরির আগে “Course ও Session” মেনু থেকে অন্তত একটি Course এবং Academic Session যোগ করুন।</p>}
    <button className="primary" disabled={noCatalog}><Plus size={17}/>{exam ? "পরিবর্তন সংরক্ষণ" : "পরীক্ষা যোগ"}</button>
    {exam && <button type="button" className="outline-button" onClick={onCancel}>বাতিল</button>}
  </form>;
}
