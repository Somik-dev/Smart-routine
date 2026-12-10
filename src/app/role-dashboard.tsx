"use client";

import { useMemo } from "react";
import { Activity, Bell, CalendarDays, CheckCircle2, Clock3, FileText, GraduationCap } from "lucide-react";
import LaterModules from "./later-modules";
import DayProgress from "./day-progress";
import PeriodAnalysis from "./period-analysis";
import TeacherTimeline from "./teacher-timeline";
import AcademicProgressPanel from "./academic-progress-panel";
import TeacherDashboardPanel from "./teacher-dashboard-panel";
import TeacherClassStatusPanel from "./teacher-class-status-panel";
import AccountSecurityPanel from "./account-security-panel";
import { bangladeshNow, DAYS, minutes, type ClassEntry, type Teacher } from "@/lib/models";
import { useGetDepartmentDashboardQuery, type DepartmentDashboardSummary, type TeacherClassStatus } from "@/lib/store/api";

type DashboardData = { role: string; batch: string; department?: string; teacherId?: string; user: { name: string; email: string } | null; classes: ClassEntry[]; teachers: Teacher[] };
type DashboardPage = "routine" | "operations" | "announcements" | "department" | "students";
type OperationsSection = "assignments" | "exams" | "monitor";
type ClassState = "scheduled" | "in_progress" | "completed" | "cancelled" | "not_started";

const timerText = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map((value) => new Intl.NumberFormat("bn-BD", { minimumIntegerDigits: 2, useGrouping: false }).format(value)).join(":");
const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);

export default function RoleDashboard({ data, now, onNavigate, classSessions = [] }: {
  data: DashboardData;
  now: Date;
  onNavigate: (page: DashboardPage, section?: OperationsSection) => void;
  classSessions?: TeacherClassStatus[];
}) {
  const bd = bangladeshNow(now);
  const departmentSummaryQuery = useGetDepartmentDashboardQuery(undefined, { skip: data.role !== "department_head", pollingInterval: 300000, refetchOnFocus: true, refetchOnReconnect: true });
  const teacher = data.teachers.find((item) => item.email && item.email.toLowerCase() === data.user?.email.toLowerCase());
  const mine = data.role === "teacher" ? data.classes.filter((entry) => entry.teacherId === teacher?.id) : data.role === "department_head" ? data.classes : data.classes.filter((entry) => !!data.batch && entry.batch === data.batch);
  const sessionByClass = useMemo(() => new Map(classSessions.map((session) => [session.classId, session])), [classSessions]);
  const stateOf = (entry: ClassEntry): ClassState => {
    const saved = sessionByClass.get(entry.id)?.status;
    if (saved === "cancelled" || saved === "completed" || saved === "in_progress") return saved;
    if (data.role === "department_head") return minutes(entry.end) <= bd.minute ? "not_started" : "scheduled";
    if (minutes(entry.end) <= bd.minute) return "completed";
    if (minutes(entry.start) <= bd.minute) return "in_progress";
    return "scheduled";
  };
  const allToday = mine.filter((entry) => entry.day === bd.day).sort((a, b) => a.start.localeCompare(b.start));
  const canceledToday = allToday.filter((entry) => stateOf(entry) === "cancelled");
  const today = allToday.filter((entry) => stateOf(entry) !== "cancelled");
  const activeDays = new Set(mine.map((entry) => entry.day)).size;
  const runningToday = today.filter((entry) => stateOf(entry) === "in_progress").length;
  const completedToday = today.filter((entry) => stateOf(entry) === "completed").length;
  const current = today.find((entry) => stateOf(entry) === "in_progress");
  const liveDepartmentClasses = data.role === "department_head" ? today.filter((entry) => stateOf(entry) === "in_progress").sort((a, b) => a.start.localeCompare(b.start)) : [];
  const next = today.find((entry) => stateOf(entry) === "scheduled" && minutes(entry.start) > bd.minute);
  const featured = current ?? next;
  const countdownTarget = current ? minutes(current.end) : next ? minutes(next.start) : null;
  const countdownSeconds = countdownTarget === null ? 0 : Math.max(0, (countdownTarget - bd.minute) * 60 - Number(bd.clock.slice(-2)));
  const roleLabel = data.role === "teacher" ? "শিক্ষক ড্যাশবোর্ড" : data.role === "department_head" ? "বিভাগীয় প্রধানের ড্যাশবোর্ড" : "শিক্ষার্থী ড্যাশবোর্ড";
  const roomChanges = allToday.filter((entry) => !!sessionByClass.get(entry.id)?.roomOverride).length;

  return <>
    <div className="page-header"><small>{roleLabel}</small><h1>স্বাগতম, {data.user?.name}</h1><p>{data.role === "teacher" ? "আপনার রুটিন, ক্লাসের অবস্থা, পাঠ্যসূচির অগ্রগতি ও জরুরি হালনাগাদ এক জায়গায়।" : data.role === "department_head" ? `${data.department || "বিভাগ"} বিভাগের ক্লাস, পরীক্ষা ও শিক্ষার্থীর কাজ এক জায়গায় দেখুন।` : `${data.department || "বিভাগ নির্ধারণ হয়নি"} · ${data.batch || "ব্যাচ নির্ধারণ হয়নি"} · নিজের রুটিন ও পরীক্ষা দেখুন।`}</p></div>

    {data.role === "department_head" && data.teacherId && <TeacherClassStatusPanel classes={mine.filter((entry) => entry.teacherId === data.teacherId)} now={now} mode="department_head"/>}
    {data.role === "department_head" && !data.teacherId && <section className="card"><strong>নিজের ক্লাসের উপস্থিতি চালু হয়নি</strong><p className="muted-text">প্রশাসককে বিভাগীয় প্রধানের হিসাবের সঙ্গে আপনার শিক্ষক পরিচিতি যুক্ত করতে বলুন। যুক্ত হলে শিক্ষক ড্যাশবোর্ডের মতো এখানেই নিজের ক্লাস শুরু ও শেষ করতে পারবেন।</p></section>}

    {data.role === "department_head" && <section className="card department-today-status">
      <div className="card-head"><div><small>বিভাগজুড়ে পর্যবেক্ষণ</small><h2>আজকের ক্লাসের অবস্থা</h2></div><button type="button" className="outline-button" onClick={() => onNavigate("operations", "monitor")}>পর্যবেক্ষণ খুলুন</button></div>
      <p className="department-self-attendance-note">এখানে বিভাগের সব শিক্ষকের ক্লাস দেখুন। নিজের ক্লাসের উপস্থিতি ওপরের অংশ থেকে দিন; অন্য শিক্ষকদের তথ্য এখানে শুধু পর্যবেক্ষণ করা যাবে।</p>

      <div className="department-live-strip" aria-label="আজকের ক্লাসের সারাংশ"><span><Activity size={16}/> চলছে <strong>{bn(runningToday)}</strong></span><span><CheckCircle2 size={16}/> শেষ <strong>{bn(completedToday)}</strong></span><span><CalendarDays size={16}/> বাতিল <strong>{bn(canceledToday.length)}</strong></span><span><GraduationCap size={16}/> কক্ষ বদল <strong>{bn(roomChanges)}</strong></span></div>

      {allToday.length ? <div className="department-today-class-list">{allToday.map((entry) => {
        const status = stateOf(entry);
        const session = sessionByClass.get(entry.id);
        const teacherName = data.teachers.find((item) => item.id === entry.teacherId)?.name ?? "শিক্ষক";
        const label = status === "cancelled" ? "বাতিল" : status === "completed" ? "শেষ" : status === "in_progress" ? "শিক্ষক উপস্থিত · চলছে" : status === "not_started" ? "উপস্থিতি পাওয়া যায়নি" : minutes(entry.start) <= bd.minute ? "শুরু হয়নি" : "বাকি";
        const tone = status === "cancelled" || status === "completed" ? "muted" : status === "in_progress" || status === "not_started" ? "orange" : "blue";
        return <article className="department-today-class" key={entry.id}><span className="time">{entry.start}<small>{entry.end}</small></span><span className="grow"><strong>{entry.title}</strong><small>{teacherName} · {entry.batch} · {session?.roomOverride || entry.room} · {label}{status === "cancelled" && session?.reason ? ` · ${session.reason}` : ""}</small></span><span className={`badge ${tone}`}>{label}</span></article>;
      })}</div> : <p className="muted-text">আজ বিভাগের কোনো ক্লাস নির্ধারিত নেই।</p>}
    </section>}

    {data.role === "teacher" && teacher && <TeacherClassStatusPanel classes={mine} now={now}/>}

    {data.role === "department_head" && <section className={`live-class-alert ${liveDepartmentClasses.length ? "active" : ""}`} aria-live="polite"><div className="live-class-alert-heading"><Activity size={20}/><div><small>সরাসরি উপস্থিতি</small><h2>এখন চলমান ক্লাস</h2></div><strong>{bn(liveDepartmentClasses.length)}টি</strong><button type="button" className="outline-button" onClick={() => onNavigate("operations", "monitor")}>পর্যবেক্ষণ খুলুন</button></div>{liveDepartmentClasses.length ? <div className="live-class-alert-list">{liveDepartmentClasses.map((entry) => {
      const session = sessionByClass.get(entry.id);
      const teacherName = data.teachers.find((item) => item.id === entry.teacherId)?.name ?? "শিক্ষক";
      const startedAt = session?.startedAt ? new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(session.startedAt)) : "";
      const overdue = minutes(entry.end) <= bd.minute;
      return <article key={entry.id}><span className="live-class-pulse"/><strong>{entry.title}</strong><span>{teacherName}</span><span>কক্ষ {session?.roomOverride || entry.room}</span><small>{entry.start}–{entry.end}{startedAt ? ` · শুরু ${startedAt}` : ""}{overdue ? " · সময় পেরিয়েছে, শেষ নিশ্চিত হয়নি" : ""}</small></article>;
    })}</div> : <p>এখন কোনো শিক্ষক ক্লাস শুরু হিসেবে চিহ্নিত করেননি।</p>}</section>}

    {data.role === "department_head" && <DepartmentQuickStart summaryQuery={departmentSummaryQuery} onNavigate={onNavigate}/>}

    <section className="role-hero"><div><span>{DAYS[bd.day]} · বাংলাদেশ সময় {bd.clock12}</span><h2>{featured ? featured.title : canceledToday.length ? "আজকের নির্ধারিত ক্লাস বাতিল হয়েছে" : "আজ আর কোনো ক্লাস নেই"}</h2><p>{featured ? `${current ? "এখন চলছে" : "পরের ক্লাস"} · ${featured.start}–${featured.end} · ${sessionByClass.get(featured.id)?.roomOverride || featured.room}` : data.role === "teacher" && !teacher ? "Admin-কে আপনার শিক্ষক প্রোফাইলে account email যোগ করতে বলুন।" : data.role === "student" && !data.batch ? "বিভাগীয় প্রধানকে আপনার ভর্তি তথ্য যোগ করতে বলুন।" : "আগামী ক্লাসের জন্য রুটিন দেখুন।"}</p>{featured && data.role !== "department_head" && <div className="role-countdown"><span>{current ? "ক্লাস শেষ হতে বাকি" : "ক্লাস শুরু হতে বাকি"}</span><strong>{timerText(countdownSeconds)}</strong></div>}</div><Clock3 size={46}/></section>



    <div className="stats role-stats"><div className="stat"><span className="stat-icon blue"><CalendarDays size={22}/></span><span>সাপ্তাহিক ক্লাস</span><strong>{bn(mine.length)}</strong></div><div className="stat"><span className="stat-icon purple"><CalendarDays size={22}/></span><span>রুটিনের দিন</span><strong>{bn(activeDays)}</strong></div><div className="stat"><span className="stat-icon orange"><Clock3 size={22}/></span><span>আজকের ক্লাস</span><strong>{bn(allToday.length)}</strong></div><div className="stat"><span className="stat-icon green"><Activity size={22}/></span><span>এখন চলছে</span><strong>{bn(runningToday)}</strong></div></div>



    {data.role === "department_head" && <DayProgress total={today.length} completed={completedToday} running={runningToday}/>}
    {data.role === "department_head" && <PeriodAnalysis classes={mine} teachers={data.teachers} scopeLabel="নিজের বিভাগ"/>}
    {data.role === "department_head" && <TeacherTimeline classes={mine} teachers={data.teachers} now={now}/>}
    {data.role === "department_head" && <AcademicProgressPanel role="department_head" department={data.department ?? ""} teachers={data.teachers} classes={mine}/>}
    {data.role === "teacher" && teacher && <AcademicProgressPanel role="teacher" department={teacher.department} teachers={[teacher]} classes={mine}/>}
    {data.role === "teacher" && teacher && <TeacherDashboardPanel teacher={teacher} classes={mine} now={now} onNavigate={(page) => onNavigate(page)}/>}
    {data.role === "teacher" && !teacher && <section className="card"><strong>শিক্ষক profile account-এর সঙ্গে যুক্ত হয়নি</strong><p className="muted-text">Admin-কে profile-এ আপনার login email যুক্ত করতে বলুন; তাহলেই নিজের routine, class ও syllabus progress দেখা যাবে।</p></section>}
    {data.role === "student" && <div className="two-col"><section className="card"><div className="card-head"><div><small>নিজস্ব সময়সূচি</small><h2>আজ আমার ক্লাস</h2></div></div>{allToday.length ? allToday.map((entry) => {
      const status = stateOf(entry);
      const label = status === "cancelled" ? "বাতিল" : status === "completed" ? "শেষ" : status === "in_progress" ? "শিক্ষক উপস্থিত · চলছে" : status === "not_started" ? "উপস্থিতি পাওয়া যায়নি" : "বাকি";
      const tone = status === "cancelled" || status === "completed" ? "muted" : status === "in_progress" ? "orange" : status === "not_started" ? "orange" : "blue";
      return <div className="class-row" key={entry.id}><span className="time">{entry.start}<small>{entry.end}</small></span><span className="grow"><strong>{entry.title}</strong><small>{entry.batch} · {sessionByClass.get(entry.id)?.roomOverride || entry.room} · {label}{status === "cancelled" && sessionByClass.get(entry.id)?.reason ? ` · ${sessionByClass.get(entry.id)?.reason}` : ""}</small></span><span className={`badge ${tone}`}>{label}</span></div>;
    }) : <p className="muted-text">আজ কোনো ক্লাস নেই।</p>}{canceledToday.length > 0 && <p className="department-cancelled-note">বাতিল ক্লাস “বাতিল” চিহ্নে রাখা হয়েছে; আজকের চলমান ক্লাসের হিসাবে সেগুলো ধরা হয়নি।</p>}<button className="link-button" onClick={() => onNavigate("routine")}>পুরো রুটিন দেখুন</button></section>
      <section className="card"><div className="card-head"><div><small>দ্রুত কাজ</small><h2>রুটিনের কাজ</h2></div><GraduationCap size={21}/></div><button className="landing-link" onClick={() => onNavigate("routine")}><CalendarDays size={20}/><span><strong>আমার সাপ্তাহিক রুটিন</strong><small>দিন, ব্যাচ ও সেশন অনুযায়ী ক্লাস দেখুন</small></span></button><button className="landing-link" onClick={() => onNavigate("announcements")}><Bell size={20}/><span><strong>ঘোষণা দেখুন</strong><small>কলেজের সর্বশেষ খবর</small></span></button></section></div>}
    {data.role === "department_head" && <LaterModules role={data.role} onOpen={(section) => onNavigate("operations", section)}/>}
    {data.role === "teacher" && <LaterModules role={data.role} onOpen={(section) => onNavigate("operations", section)}/>}
    {(data.role === "teacher" || data.role === "department_head") && <AccountSecurityPanel/>}
  </>;
}

function DepartmentQuickStart({ summaryQuery, onNavigate }: {
  summaryQuery: ReturnType<typeof useGetDepartmentDashboardQuery>;
  onNavigate: (page: DashboardPage, section?: OperationsSection) => void;
}) {
  const summary: DepartmentDashboardSummary | undefined = summaryQuery.data;
  const isLoading = summaryQuery.isLoading;
  const actions = [
    { icon: CalendarDays, title: "ক্লাস রুটিন", note: "ক্লাস যোগ, খোঁজা, সম্পাদনা ও ফাইল থেকে যোগ", onClick: () => onNavigate("department") },
    { icon: GraduationCap, title: "শিক্ষার্থী", note: "পরিচিতি তৈরি, খোঁজা, সম্পাদনা ও ফাইল থেকে যোগ", onClick: () => onNavigate("students") },
    { icon: FileText, title: "পরীক্ষা ও ফলাফল", note: "পরীক্ষা তৈরি, নম্বর ও প্রকাশ", onClick: () => onNavigate("operations", "exams") },
    { icon: Activity, title: "ক্লাস পর্যবেক্ষণ", note: "উপস্থিতি ও ক্লাসের হিসাব", onClick: () => onNavigate("operations", "monitor") },
    { icon: Bell, title: "ঘোষণা", note: "বিভাগের নোটিশ পরিচালনা", onClick: () => onNavigate("announcements") },
  ];

  return <section className="department-dashboard-guide">
    <div className="department-guide-heading"><span>বিভাগ পরিচালনা</span><h2>কোথা থেকে কী করবেন?</h2><p>সাধারণ কাজগুলো এখান থেকেই খুলুন। নিচে আসন্ন পরীক্ষা ও ফলাফলের বাকি কাজ দেখানো হয়েছে।</p></div>
    <div className="department-dashboard-actions">{actions.map(({ icon: Icon, title, note, onClick }, index) => <button type="button" className="department-dashboard-action" key={title} onClick={onClick}><span className="department-action-icon"><Icon size={20}/></span><span className="department-action-copy"><small>ধাপ {bn(index + 1)}</small><strong>{title}</strong><em>{note}</em></span></button>)}</div>
    <div className="department-summary-grid">
      <section className="card department-summary-card"><div className="department-summary-head"><span className="department-summary-icon blue"><CalendarDays size={18}/></span><div><small>আগামী ৩০ দিন</small><h3>আসন্ন পরীক্ষা</h3></div><strong>{isLoading ? "…" : bn(summary?.upcoming.totalCount ?? 0)}</strong></div>
        {summaryQuery.isError ? <p className="muted-text">পরীক্ষার তথ্য পাওয়া যায়নি। আবার চেষ্টা করুন।</p> : summary?.upcoming.exams.length ? <ul className="department-summary-list">{summary.upcoming.exams.map((exam) => <li key={exam.id}><span><strong>{exam.title}</strong><small>{exam.date} · {exam.start}–{exam.end} · {exam.batch}</small></span></li>)}</ul> : <p className="muted-text">{isLoading ? "পরীক্ষার তথ্য লোড হচ্ছে…" : "আগামী ৩০ দিনে কোনো পরীক্ষা নেই।"}</p>}
        <button type="button" className="department-summary-link" onClick={() => onNavigate("operations", "exams")}>পরীক্ষা ও ফলাফল খুলুন <span>→</span></button>
      </section>
      <section className="card department-summary-card"><div className="department-summary-head"><span className="department-summary-icon orange"><CheckCircle2 size={18}/></span><div><small>সমাপ্ত পরীক্ষার কাজ</small><h3>অসম্পূর্ণ ফলাফল</h3></div><strong>{isLoading ? "…" : bn(summary?.incompleteResults.examCount ?? 0)}</strong></div>
        <p className="department-missing-count">{isLoading ? "তথ্য লোড হচ্ছে…" : `${bn(summary?.incompleteResults.missingStudentCount ?? 0)} জন শিক্ষার্থীর নম্বর বাকি`}</p>
        {summaryQuery.isError ? <p className="muted-text">ফলাফলের তথ্য পাওয়া যায়নি। আবার চেষ্টা করুন।</p> : summary?.incompleteResults.exams.length ? <ul className="department-summary-list">{summary.incompleteResults.exams.map((exam) => <li key={exam.id}><span><strong>{exam.title}</strong><small>{exam.date} · {bn(exam.recordedCount)} / {bn(exam.studentCount)} জনের নম্বর</small></span><b>{bn(exam.missingCount)} বাকি</b></li>)}</ul> : <p className="muted-text">{isLoading ? "ফলাফলের তথ্য লোড হচ্ছে…" : "অসম্পূর্ণ ফলাফল নেই।"}</p>}
        <button type="button" className="department-summary-link" onClick={() => onNavigate("operations", "exams")}>ফলাফল সম্পন্ন করুন <span>→</span></button>
      </section>
    </div>
  </section>;
}
