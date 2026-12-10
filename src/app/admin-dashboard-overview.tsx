"use client";

import { useState } from "react";
import { Activity, BarChart3, CalendarDays, ChevronLeft, ChevronRight, FileText, Users } from "lucide-react";
import { bangladeshNow, DAYS, minutes, type ClassEntry } from "@/lib/models";
import { useGetTeacherDashboardQuery, type RoutineData, type TeacherClassStatus } from "@/lib/store/api";
import AdminStudentComplaints from "./admin-student-complaints";

type DashboardClass = ClassEntry & { teacherName: string };
type Props = {
  stats?: RoutineData["publicStats"];
  todayClasses: DashboardClass[];
  todayClassesLimit: number;
  sessions: TeacherClassStatus[];
  now: Date;
  onNavigate: (page: "admin" | "analysis" | "routine" | "operations", section?: "exams" | "monitor") => void;
};

const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);

export default function AdminDashboardOverview({ stats, todayClasses, todayClassesLimit, sessions, now, onNavigate }: Props) {
  const [page, setPage] = useState(0);
  const today = bangladeshNow(now);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(todayClasses.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const rows = todayClasses.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const sessionByClass = new Map(sessions.map((session) => [session.classId, session]));
  const { data: liveStatus } = useGetTeacherDashboardQuery(undefined, { pollingInterval: 20000 });
  const liveClasses = liveStatus?.liveClasses ?? [];

  function classState(entry: DashboardClass) {
    const status = sessionByClass.get(entry.id)?.status;
    if (status === "cancelled") return { label: "বাতিল", tone: "muted" };
    if (status === "completed") return { label: "শেষ", tone: "green" };
    if (status === "in_progress") return { label: "শিক্ষক উপস্থিত · ক্লাসে", tone: "orange" };
    if (minutes(entry.end) <= today.minute) return { label: "উপস্থিতি নেই", tone: "muted" };
    if (minutes(entry.start) <= today.minute) return { label: "শুরু হয়নি", tone: "orange" };
    return { label: "বাকি", tone: "blue" };
  }

  return <>
    <section className="admin-dashboard-welcome">
      <div><small>আজকের সারসংক্ষেপ · {DAYS[today.day]}</small><h1>আজকের কাজ এক নজরে</h1><p>ক্লাসের বর্তমান অবস্থা দেখুন, আর প্রয়োজনীয় কাজ সরাসরি এখান থেকে খুলুন। সারাংশ পাঁচ মিনিটে, চলমান অবস্থার তথ্য ২০ সেকেন্ডে হালনাগাদ হয়।</p></div>
      <div className="admin-overview-actions"><button className="primary" onClick={() => onNavigate("admin")}>HSC ক্লাস রুটিন পরিচালনা</button><button className="outline-button" onClick={() => onNavigate("operations", "exams")}>HSC পরীক্ষার রুটিন</button></div>
    </section>

    <div className="stats admin-dashboard-stats">
      <div className="stat"><span className="stat-icon blue"><Users size={22}/></span><span>মোট শিক্ষক</span><strong>{bn(stats?.teachers ?? 0)}</strong></div>
      <div className="stat"><span className="stat-icon purple"><CalendarDays size={22}/></span><span>সাপ্তাহিক মোট ক্লাস</span><strong>{bn(stats?.classes ?? 0)}</strong></div>
      <div className="stat"><span className="stat-icon orange"><Activity size={22}/></span><span>আজকের মোট ক্লাস</span><strong>{bn(stats?.today ?? 0)}</strong></div>
      <button className="stat admin-analysis-link" onClick={() => onNavigate("analysis")}><span className="stat-icon green"><BarChart3 size={22}/></span><span>বিস্তারিত বিশ্লেষণ</span><strong><FileText size={18}/> দেখুন</strong></button>
    </div>

    <section className={`live-class-alert ${liveClasses.length ? "active" : ""}`} aria-live="polite">
      <div className="live-class-alert-heading"><Activity size={20}/><div><small>সরাসরি উপস্থিতি</small><h2>এখন চলমান ক্লাস</h2></div><strong>{bn(liveClasses.length)}টি</strong><button type="button" className="outline-button" onClick={() => onNavigate("operations", "monitor")}>পর্যবেক্ষণ খুলুন</button></div>
      {liveClasses.length ? <div className="live-class-alert-list">{liveClasses.map((entry) => {
        const startedAt = entry.startedAt ? new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(entry.startedAt)) : "";
        const overdue = minutes(entry.end) <= today.minute;
        return <article key={entry.id}><span className="live-class-pulse"/><strong>{entry.title}</strong><span>{entry.teacherName}</span><span>কক্ষ {entry.room}</span><small>{entry.start}–{entry.end}{startedAt ? ` · শুরু ${startedAt}` : ""}{overdue ? " · সময় পেরিয়েছে, শেষ নিশ্চিত হয়নি" : ""}</small></article>;
      })}</div> : <p>এখন কোনো শিক্ষক ক্লাস শুরু হিসেবে চিহ্নিত করেননি।</p>}
    </section>

    <section className="card admin-dashboard-today" id="admin-today-classes">
      <div className="card-head"><div><small>{DAYS[today.day]} · {today.clock12}</small><h2>আজকের ক্লাস</h2><p className="muted-text">শিক্ষক, সময় ও কক্ষ দেখে বর্তমান অবস্থা বুঝুন।</p></div><button className="outline-button" onClick={() => onNavigate("routine")}>পুরো রুটিন দেখুন</button></div>
      {todayClasses.length ? <>
        <div className="admin-dashboard-class-list">{rows.map((entry) => {
          const state = classState(entry);
          const session = sessionByClass.get(entry.id);
          const startedAt = session?.startedAt ? new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(session.startedAt)) : "";
          return <article className="class-row" key={entry.id}><span className="time">{entry.start}<small>{entry.end}</small></span><span className="grow"><strong>{entry.title}</strong><small>{entry.teacherName} · {entry.batch} · কক্ষ {session?.roomOverride || entry.room}{startedAt ? ` · শুরু ${startedAt}` : ""}</small></span><span className={`badge ${state.tone}`}>{state.label}</span></article>;
        })}</div>
        {stats && stats.today > todayClassesLimit && <p className="muted-text">দ্রুত দেখানোর জন্য প্রথম {bn(todayClassesLimit)}টি ক্লাস রাখা হয়েছে। পুরো তালিকা ক্লাস রুটিনে দেখুন।</p>}
        <div className="admin-dashboard-pagination"><small>{bn(safePage * pageSize + 1)}–{bn(Math.min((safePage + 1) * pageSize, todayClasses.length))} / {bn(todayClasses.length)}টি দেখানো হচ্ছে</small><div><button className="outline-button" disabled={safePage === 0} onClick={() => setPage(safePage - 1)} aria-label="আগের ক্লাসের তালিকা"><ChevronLeft size={17}/> আগের</button><button className="outline-button" disabled={safePage + 1 >= pageCount} onClick={() => setPage(safePage + 1)} aria-label="পরের ক্লাসের তালিকা">পরের <ChevronRight size={17}/></button></div></div>
      </> : <p className="muted-text">আজকের জন্য কোনো ক্লাস নির্ধারিত নেই। পুরো সপ্তাহের জন্য ক্লাস রুটিন খুলুন।</p>}
    </section>
    <AdminStudentComplaints />
  </>;
}
