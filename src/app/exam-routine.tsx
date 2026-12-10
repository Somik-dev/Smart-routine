"use client";

import SearchableSelect from "./searchable-select";

import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CalendarDays, Clock3, MapPin, Printer, RefreshCw, Search } from "lucide-react";
import { apiErrorMessage, useGetPublicExamRoutineQuery, type PublicExamRoutineEntry } from "@/lib/store/api";

const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("bn-BD", {
    timeZone: "Asia/Dhaka",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00+06:00`));
}

function monthLabel(value: string) {
  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("bn-BD", { month: "long", year: "numeric", timeZone: "Asia/Dhaka" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
}

function examSearchText(exam: PublicExamRoutineEntry) {
  return [exam.title, exam.courseCode, exam.courseName, exam.department, exam.program, exam.level, exam.batch, exam.year, exam.section, exam.room]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase();
}

export default function ExamRoutine() {
  const reduceMotion = useReducedMotion();
  const { data = [], isLoading, isError, error, refetch } = useGetPublicExamRoutineQuery(undefined, { pollingInterval: 60000 });
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [month, setMonth] = useState("");
  const [sortBy, setSortBy] = useState("date-asc");
  const resultsRef = useRef<HTMLDivElement>(null);

  const departments = useMemo(() => [...new Set(data.map((exam) => exam.department).filter((value): value is string => !!value))].sort((a, b) => a.localeCompare(b, "bn")), [data]);
  const months = useMemo(() => [...new Set(data.map((exam) => exam.date.slice(0, 7)))].sort(), [data]);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return data.filter((exam) =>
      (!department || exam.department === department) &&
      (!month || exam.date.startsWith(month)) &&
      (!query || examSearchText(exam).includes(query))
    ).sort((a, b) => {
      const dateOrder = a.date.localeCompare(b.date) || a.start.localeCompare(b.start);
      return sortBy === "date-desc" ? -dateOrder : dateOrder;
    });
  }, [data, department, month, search, sortBy]);
  const grouped = useMemo(() => {
    const groups = new Map<string, PublicExamRoutineEntry[]>();
    for (const exam of filtered) groups.set(exam.date, [...(groups.get(exam.date) ?? []), exam]);
    return [...groups.entries()];
  }, [filtered]);

  return <div className="exam-routine-page">
    <div className="page-header">
      <small>একাডেমিক সময়সূচি</small>
      <h1>পরীক্ষার রুটিন</h1>
      <p>আসন্ন ইনকোর্স পরীক্ষার তারিখ, সময়, বিভাগ ও কক্ষ দেখুন। নতুন পরীক্ষা যোগ বা পরিবর্তন হলে তালিকা নিজে থেকেই হালনাগাদ হবে।</p>
    </div>

    <form className="portal-filter-panel" onSubmit={(event) => { event.preventDefault(); resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
      <div className="portal-search-heading"><small>পরীক্ষার সময়সূচি</small><h2>পরীক্ষার রুটিন খুঁজুন</h2><p>শিরোনাম, বিভাগ বা মাস দিয়ে খুঁজে প্রয়োজনীয় পরীক্ষাটি বের করুন।</p></div>
      <div className="portal-search-grid">
        <label className="portal-search-field portal-search-keyword"><span>কীওয়ার্ড</span><div className="portal-search-input"><Search size={17}/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="পরীক্ষা, বিষয় বা কক্ষ" aria-label="পরীক্ষার রুটিন খুঁজুন"/></div></label>
        <label className="portal-search-field"><span>বিভাগ</span><SearchableSelect value={department} onChange={(event) => setDepartment(event.target.value)}><option value="">সব বিভাগ</option>{departments.map((item) => <option value={item} key={item}>{item}</option>)}</SearchableSelect></label>
        <label className="portal-search-field"><span>মাস</span><SearchableSelect value={month} onChange={(event) => setMonth(event.target.value)}><option value="">সব মাস</option>{months.map((item) => <option value={item} key={item}>{monthLabel(item)}</option>)}</SearchableSelect></label>
        <label className="portal-search-field"><span>সাজান</span><SearchableSelect value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="date-asc">আগের তারিখ আগে</option><option value="date-desc">পরের তারিখ আগে</option></SearchableSelect></label>
      </div>
      <div className="portal-search-actions"><p>ফিল্টার বেছে নিয়ে “খুঁজুন” চাপুন; ফলাফল নিচে দেখাবে।</p><div><button className="outline-button" type="button" onClick={() => { setSearch(""); setDepartment(""); setMonth(""); setSortBy("date-asc"); }}>ফিল্টার মুছুন</button><button className="primary" type="submit"><Search size={16}/> খুঁজুন</button></div></div>
    </form>

    {isError && <div className="card exam-routine-state" role="alert"><p>{apiErrorMessage(error, "পরীক্ষার রুটিন লোড করা যায়নি।")}</p><button type="button" className="outline-button" onClick={() => void refetch()}><RefreshCw size={16}/> আবার চেষ্টা করুন</button></div>}
    {isLoading && !data.length && <div className="card exam-routine-state" role="status">পরীক্ষার রুটিন লোড হচ্ছে…</div>}
    {!isLoading && !isError && !grouped.length && <div className="card exam-routine-state"><CalendarDays size={26}/><strong>{data.length ? "এই filter-এ পরীক্ষা পাওয়া যায়নি" : "এখনো কোনো আসন্ন পরীক্ষা নেই"}</strong><span>{data.length ? "বিভাগ, মাস বা খোঁজার শব্দ বদলে দেখুন।" : "পরীক্ষা নির্ধারণ হলে এই পেজে সময়সূচি দেখা যাবে।"}</span></div>}

    <div className="exam-routine-results-heading" ref={resultsRef}><div><small>প্রকাশিত সময়সূচি</small><h2>পরীক্ষার তালিকা</h2></div><span>{bn(filtered.length)}টি পরীক্ষা</span><button className="outline-button exam-routine-print" type="button" onClick={() => window.print()}><Printer size={16}/> প্রিন্ট / PDF</button></div>
    <div className="exam-routine-days">
      {grouped.map(([date, exams], index) => <motion.section className="card exam-routine-day" key={date} initial={reduceMotion ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: reduceMotion ? 0 : 0.36, delay: reduceMotion ? 0 : Math.min(index * 0.05, 0.2) }}>
        <div className="exam-routine-day-heading"><div><small>{date.slice(0, 7)}</small><h2>{dateLabel(date)}</h2></div><span className="badge blue">{bn(exams.length)}টি পরীক্ষা</span></div>
        <div className="exam-routine-list">{exams.map((exam) => search.trim() ? <details className="exam-routine-result" key={exam.id}>
          <summary>{exam.courseName ? `${exam.courseCode ? `${exam.courseCode} · ` : ""}${exam.courseName}` : exam.title}</summary>
          <div className="exam-routine-result-details">
            {exam.courseName && <p>{exam.title}</p>}
            <p><CalendarDays size={16}/>{dateLabel(exam.date)}</p>
            <p><Clock3 size={16}/>{exam.start}–{exam.end}</p>
            <p><MapPin size={16}/>{exam.room}</p>
            <p>{[exam.department, exam.program, exam.level, exam.batch].filter(Boolean).join(" · ")}</p>
            <small>{[exam.academicSession, exam.year, exam.section ? `Section ${exam.section}` : ""].filter(Boolean).join(" · ")}</small>
          </div>
        </details> : <article className="exam-routine-item" key={exam.id}>
          <div className="exam-routine-time"><Clock3 size={17}/><strong>{exam.start}–{exam.end}</strong></div>
          <div className="exam-routine-details"><h3>{exam.courseName ? `${exam.courseCode ? `${exam.courseCode} · ` : ""}${exam.courseName}` : exam.title}</h3>{exam.courseName && <p>{exam.title}</p>}<p>{[exam.department, exam.program, exam.level, exam.batch].filter(Boolean).join(" · ")}</p><small>{[exam.academicSession, exam.year, exam.section ? `Section ${exam.section}` : ""].filter(Boolean).join(" · ")}</small></div>
          <span className="exam-routine-room"><MapPin size={15}/>{exam.room}</span>
        </article>)}</div>
      </motion.section>)}
    </div>
  </div>;
}
