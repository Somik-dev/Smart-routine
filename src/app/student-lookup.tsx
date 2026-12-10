"use client";

import SearchableSelect from "./searchable-select";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { BookOpen, CalendarDays, CheckCircle2, Clock3, GraduationCap, MapPin, Search, ShieldCheck } from "lucide-react";
import { DAYS } from "@/lib/models";
import { apiErrorMessage, useGetStudentLookupChallengeQuery, useLookupStudentMutation, type StudentLookupResult } from "@/lib/store/api";
import StudentComplaintBox from "./student-complaint-box";

type ProgramType = "honours" | "degree_pass" | "masters";
const programs: { value: ProgramType; label: string }[] = [
  { value: "honours", label: "অনার্স" },
  { value: "degree_pass", label: "ডিগ্রি" },
  { value: "masters", label: "মাস্টার্স" },
];
const sessionOptions = Array.from({ length: 18 }, (_, index) => {
  const start = new Date().getFullYear() - index;
  const end = start + 1;
  return [`${start}-${String(end).slice(-2)}`, `${start}-${end}`];
}).flat();
const bn = (value: string | number) => new Intl.NumberFormat("bn-BD").format(Number(value));

export default function StudentLookup() {
  const [programType, setProgramType] = useState<ProgramType>("honours");
  const [result, setResult] = useState<StudentLookupResult | null>(null);
  const [message, setMessage] = useState("");
  const lookupFormRef = useRef<HTMLFormElement>(null);
  const { data: challenge, isFetching: challengeLoading, isError: challengeError, refetch: refreshChallenge } = useGetStudentLookupChallengeQuery(undefined, { refetchOnMountOrArgChange: true });
  const [lookupStudent, { isLoading }] = useLookupStudentMutation();

  function clearLookup() {
    lookupFormRef.current?.reset();
    setProgramType("honours");
    setResult(null);
    setMessage("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge) {
      setMessage("যাচাই প্রশ্ন লোড হয়নি। নতুন প্রশ্ন নিয়ে আবার চেষ্টা করুন।");
      return;
    }
    const form = event.currentTarget;
    const fields = new FormData(form);
    setResult(null);
    setMessage("");
    try {
      const profile = await lookupStudent({
        programType,
        academicSession: String(fields.get("academicSession") ?? ""),
        roll: String(fields.get("roll") ?? ""),
        registrationNumber: String(fields.get("registrationNumber") ?? ""),
        challengeToken: challenge.token,
        challengeAnswer: String(fields.get("challengeAnswer") ?? ""),
      }).unwrap();
      setResult(profile);
      form.reset();
    } catch (error) {
      setMessage(apiErrorMessage(error, "তথ্য মেলেনি। সেশন, roll ও registration number যাচাই করুন।"));
    } finally {
      void refreshChallenge();
    }
  }

  return <>
    <div className="page-header">
      <small>শিক্ষার্থী সেবা</small>
      <h1>শিক্ষার্থী তথ্য খুঁজুন</h1>
      <p>প্রোগ্রাম ও academic session বেছে নিজের class roll এবং registration number দিন। মিললে আপনার profile, batch routine এবং নিজের বিভাগের routine ও পরীক্ষার সময়সূচি দেখা যাবে।</p>
    </div>

    <section className="portal-filter-panel student-lookup-card">
      <div className="portal-search-heading"><small>শিক্ষার্থী সেবা</small><h2>তথ্য যাচাই করে খুঁজুন</h2><p>আপনার প্রোগ্রাম, সেশন, রোল ও নিবন্ধন নম্বর দিয়ে তথ্য খুঁজুন।</p></div>
      <div className="student-lookup-program-picker"><span id="student-program-label">প্রোগ্রাম</span><div className="student-lookup-programs" role="group" aria-labelledby="student-program-label">
        {programs.map((program) => <button key={program.value} type="button" aria-pressed={programType === program.value} className={programType === program.value ? "selected" : ""} onClick={() => { setProgramType(program.value); setResult(null); setMessage(""); }}>
          {program.label}
        </button>)}
      </div></div>
      <form ref={lookupFormRef} className="student-lookup-form" onSubmit={submit}>
        <label>শিক্ষাবর্ষ
          <SearchableSelect name="academicSession" defaultValue="" required>
            <option value="" disabled>সেশন বাছুন</option>
            {sessionOptions.map((session) => <option key={session}>{session}</option>)}
          </SearchableSelect>
        </label>
        <label>শ্রেণি রোল
          <input name="roll" required maxLength={40} autoComplete="off" placeholder="আপনার roll number" />
        </label>
        <label>নিবন্ধন নম্বর
          <input name="registrationNumber" required minLength={4} maxLength={40} autoComplete="off" placeholder="আপনার registration number" />
        </label>
        <label className="student-lookup-challenge">যাচাই করুন
          <span className="student-lookup-challenge-row"><span><ShieldCheck size={17}/>{challengeLoading ? "প্রশ্ন লোড হচ্ছে…" : challengeError ? "প্রশ্ন পাওয়া যায়নি" : challenge?.prompt ?? "নতুন প্রশ্ন নিন"}</span>
          <input name="challengeAnswer" required inputMode="numeric" autoComplete="off" aria-label="যাচাই প্রশ্নের উত্তর" placeholder="উত্তর লিখুন" /></span>
        </label>
        {challengeError && <button className="outline-button student-lookup-retry" type="button" onClick={() => void refreshChallenge()} disabled={challengeLoading}>নতুন যাচাই প্রশ্ন নিন</button>}
        {message && <p className="student-lookup-message" role="alert">{message}</p>}
        <div className="portal-search-actions student-lookup-actions"><p>ফর্ম পূরণ করে “তথ্য খুঁজুন” চাপুন।</p><div><button className="outline-button" type="button" onClick={clearLookup}>তথ্য মুছুন</button><button className="primary student-lookup-submit" type="submit" disabled={isLoading || challengeLoading || !challenge}><Search size={17}/>{isLoading ? "তথ্য খোঁজা হচ্ছে…" : "তথ্য খুঁজুন"}</button></div></div>
      </form>
      <p className="student-lookup-privacy"><ShieldCheck size={15}/> শুধু মেলা শিক্ষার্থীর profile ও নিজের বিভাগের academic তথ্য দেখানো হয়; অন্য শিক্ষার্থীর profile, email বা যোগাযোগের তথ্য প্রকাশ করা হয় না।</p>
    </section>

    {result && <LookupResult result={result}/>}
  </>;
}

function LookupResult({ result }: { result: StudentLookupResult }) {
  const reduceMotion = useReducedMotion();
  const student = result.student;
  const classesByDay = result.classes.reduce<Record<number, typeof result.classes>>((days, entry) => {
    (days[entry.day] ??= []).push(entry);
    return days;
  }, {});

  return <motion.section className="student-lookup-results" aria-live="polite" initial={reduceMotion ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.38, ease: "easeOut" }}>
    <div className="student-lookup-result-title"><div><small>তথ্য পাওয়া গেছে</small><h2>শিক্ষার্থীর একাডেমিক তথ্য</h2></div>{student.isDemo && <span className="badge orange">নমুনা তথ্য</span>}</div>
    <nav className="student-dashboard-nav" aria-label="আপনার তথ্য"><a href="#student-profile">প্রোফাইল</a><a href="#student-routine">আমার রুটিন</a><a href="#student-assignments">শিক্ষকের কাজ</a><a href="#student-exams">পরীক্ষা</a><a href="#student-results">ফলাফল</a><a href="#student-complaint">অভিযোগ</a></nav>
    <div className="stats student-dashboard-stats"><div className="stat"><span>সাপ্তাহিক ক্লাস</span><strong>{bn(result.classes.length)}</strong></div><div className="stat"><span>রুটিনের দিন</span><strong>{bn(new Set(result.classes.map((entry) => entry.day)).size)}</strong></div><div className="stat"><span>আসন্ন পরীক্ষা</span><strong>{bn(result.exams.length)}</strong></div><div className="stat"><span>প্রকাশিত ফল</span><strong>{bn(result.examResults.length)}</strong></div></div>
    <div className="card student-lookup-profile" id="student-profile">
      <div className="student-lookup-name"><span><GraduationCap size={21}/></span><div><small>{student.department} বিভাগ</small><h3>{student.name}</h3></div><CheckCircle2 size={19}/></div>
      <div className="student-lookup-profile-grid">
        <p><span>প্রোগ্রাম</span><strong>{student.program}</strong></p>
        <p><span>বিষয়</span><strong>{student.subject}</strong></p>
        <p><span>Academic session</span><strong>{student.academicSession}</strong></p>
        <p><span>বর্ষ / পর্ব</span><strong>{student.year}</strong></p>
        <p><span>Class roll</span><strong>{student.roll}</strong></p>
        <p><span>Registration number</span><strong>{student.registrationNumber}</strong></p>
        <p><span>Section</span><strong>{student.section || "—"}</strong></p>
        <p><span>Batch</span><strong>{student.batch}</strong></p>
      </div>
    </div>

    <section className="card student-lookup-schedule" id="student-routine">
      <div className="card-head"><div><small>{student.department} · {student.academicSession}</small><h2>আপনার সাপ্তাহিক ক্লাস</h2></div><BookOpen size={20}/></div>
      {result.classes.length ? <div className="student-lookup-day-list">{Object.entries(classesByDay).sort(([left], [right]) => Number(left) - Number(right)).map(([day, entries]) => <section className="student-lookup-day" key={day}>
        <h3>{DAYS[Number(day)] ?? "দিন নির্ধারিত নয়"}</h3>
        {entries.map((entry, index) => <article className="student-lookup-class" key={`${day}-${entry.start}-${index}`}>
          <span className="student-lookup-time"><Clock3 size={15}/>{entry.start}–{entry.end}</span>
          <div><strong>{entry.title}</strong><small>{entry.teacherName}{entry.teacherDesignation ? ` · ${entry.teacherDesignation}` : ""}</small></div>
          <span className="student-lookup-room"><MapPin size={14}/>{entry.roomOverride || entry.room}</span>
          {entry.status === "cancelled" && <span className="badge muted">বাতিল</span>}{entry.status === "in_progress" && <span className="badge orange">চলছে</span>}{entry.status === "completed" && <span className="badge green">শেষ</span>}
        </article>)}
      </section>)}</div> : <p className="student-lookup-empty">এই batch-এর ক্লাস রুটিন এখনো যোগ করা হয়নি।</p>}
    </section>

    <section className="card student-lookup-schedule">
      <div className="card-head"><div><small>{student.department} · {student.academicSession}</small><h2>বিভাগের সাপ্তাহিক রুটিন</h2></div><BookOpen size={20}/></div>
      {result.departmentClasses.length ? <div className="student-lookup-day-list">{Object.entries(result.departmentClasses.reduce<Record<number, typeof result.departmentClasses>>((days, entry) => {
        (days[entry.day] ??= []).push(entry);
        return days;
      }, {})).sort(([left], [right]) => Number(left) - Number(right)).map(([day, entries]) => <section className="student-lookup-day" key={`department-${day}`}>
        <h3>{DAYS[Number(day)] ?? "দিন নির্ধারিত নয়"}</h3>
        {entries.map((entry, index) => <article className="student-lookup-class" key={`department-${day}-${entry.start}-${index}`}>
          <span className="student-lookup-time"><Clock3 size={15}/>{entry.start}–{entry.end}</span>
          <div><strong>{entry.title}</strong><small>{entry.teacherName} · {entry.batch} · {entry.year} · Section {entry.section}</small></div>
          <span className="student-lookup-room"><MapPin size={14}/>{entry.room}</span>
        </article>)}
      </section>)}</div> : <p className="student-lookup-empty">এই session-এর বিভাগের রুটিন এখনো যোগ করা হয়নি।</p>}
      {result.departmentClasses.length === 500 && <p className="student-lookup-count">দেখানো ৫০০টি ক্লাসে সীমাবদ্ধ। পূর্ণ routine-এর জন্য কলেজের routine page দেখুন।</p>}
    </section>

    <section className="card student-lookup-schedule" id="student-exams">
      <div className="card-head"><div><small>বিভাগীয় সময়সূচি</small><h2>পরীক্ষার সময়সূচি</h2></div><CalendarDays size={20}/></div>
      {result.exams.length ? result.exams.map((exam, index) => <article className="student-lookup-exam" key={`${exam.date}-${exam.title}-${index}`}>
        <span>{exam.date}</span><div><strong>{exam.title}</strong><small>{exam.start}–{exam.end} · কক্ষ {exam.room}</small></div>
      </article>) : <p className="student-lookup-empty">আপনার batch-এর কোনো আসন্ন পরীক্ষার সময়সূচি যোগ করা হয়নি।</p>}
      <small className="student-lookup-count">{bn(result.classes.length)}টি class · {bn(result.exams.length)}টি আসন্ন পরীক্ষা</small>
    </section>

    <section className="card student-lookup-schedule" id="student-assignments">
      <div className="card-head"><div><small>{student.department} · {student.academicSession} · {student.year}</small><h2>শিক্ষকের দেওয়া কাজ</h2></div><BookOpen size={20}/></div>
      {result.assignments.length ? result.assignments.map((item) => <article className="student-lookup-exam" key={item.id}>
        <span>জমা: {item.dueDate}</span><div><strong>{item.title}</strong><small>{item.description}</small><small>শিক্ষক: {item.teacherName}</small></div>
      </article>) : <p className="student-lookup-empty">আপনার বিভাগ, বর্ষ ও সেশনের জন্য এখনো কোনো কাজ দেওয়া হয়নি।</p>}
      <small className="student-lookup-count">শুধু আপনার নির্দিষ্ট বিভাগ, সেশন, বর্ষ ও section-এর ক্লাসে দেওয়া কাজ এখানে দেখানো হয়।</small>
    </section>

    <section className="card student-lookup-schedule student-result-card" id="student-results">
      <div className="card-head"><div><small>শুধু প্রকাশিত ফলাফল</small><h2>ইনকোর্স পরীক্ষার ফল</h2></div><CheckCircle2 size={20}/></div>
      {result.examResults.length ? <div className="student-results-list">{result.examResults.map((item) => {
        const passed = item.status === "present" && item.marksObtained >= item.passMarks;
        const resultLabel = item.status === "absent" ? "অনুপস্থিত" : passed ? "উত্তীর্ণ" : "অনুত্তীর্ণ";
        const resultClass = item.status === "absent" ? "orange" : passed ? "green" : "red";
        return <article className="student-result-row" key={item.examId}>
          <div><strong>{item.title}</strong><small>{item.date} · পাশ নম্বর {bn(item.passMarks)}</small></div>
          <strong className="student-result-score">{bn(item.marksObtained)} / {bn(item.totalMarks)}</strong>
          <span className={`badge ${resultClass}`}>{resultLabel}</span>
        </article>;
      })}</div> : <p className="student-lookup-empty">এই session-এর কোনো ইনকোর্স ফল এখনো প্রকাশ করা হয়নি।</p>}
    </section>
    <StudentComplaintBox token={result.complaintToken} />
  </motion.section>;
}
