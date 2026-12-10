"use client";

import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Bell, CalendarDays, Clock3, Download, Megaphone, UserRound } from "lucide-react";
import { apiErrorMessage, useGetAnnouncementsQuery, useGetOperationsQuery, useGetTeacherDashboardQuery, useUpdateTeacherDashboardMutation } from "@/lib/store/api";
import { DAYS, bangladeshNow, minutes, serviceDuration, type ClassEntry, type Teacher } from "@/lib/models";

const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);
const bdDate = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const emptyDashboard = { classSessions: [], alerts: [] };

export default function TeacherDashboardPanel({ teacher, classes, now, onNavigate }: { teacher: Teacher; classes: ClassEntry[]; now: Date; onNavigate: (page: "routine" | "announcements") => void }) {
  const { data = emptyDashboard, isError, refetch } = useGetTeacherDashboardQuery(undefined, { pollingInterval: 30000 });
  const { data: announcements = [] } = useGetAnnouncementsQuery(undefined, { pollingInterval: 60000 });
  const [update, { isLoading: saving }] = useUpdateTeacherDashboardMutation();
  const [message, setMessage] = useState("");
  const exportRef = useRef<HTMLDivElement>(null);
  const today = bangladeshNow(now);
  const date = bdDate(now);
  const todayClasses = classes.filter((entry) => entry.day === today.day).sort((a, b) => a.start.localeCompare(b.start));
  const statuses = new Map(data.classSessions.map((item) => [item.classId, item]));
  const weekHours = Math.round(classes.reduce((total, entry) => total + minutes(entry.end) - minutes(entry.start), 0) / 60 * 10) / 10;
  const completeCount = todayClasses.filter((entry) => statuses.get(entry.id)?.status === "completed").length;
  const liveClasses = todayClasses.filter((entry) => statuses.get(entry.id)?.status === "in_progress");
  const month = date.slice(0, 7);
  const { data: operations } = useGetOperationsQuery({ month, date });
  const upcomingExams = operations?.totals.upcomingExams ?? 0;
  const leaveActive = !!teacher.leaveFrom && !!teacher.leaveTo && teacher.leaveFrom <= date && teacher.leaveTo >= date;
  const service = teacher.joiningDate ? serviceDuration(teacher.joiningDate, now) : null;

  async function saveLeave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setMessage("");
    try {
      await update({ kind: "leave", leaveFrom: String(values.get("leaveFrom") ?? ""), leaveTo: String(values.get("leaveTo") ?? ""), leaveReason: String(values.get("leaveReason") ?? "") }).unwrap();
      setMessage("ছুটির তথ্য সংরক্ষিত হয়েছে");
    } catch (error) { setMessage(apiErrorMessage(error, "ছুটির তথ্য সংরক্ষণ করা যায়নি")); }
  }

  async function clearLeave() {
    try {
      await update({ kind: "leave", leaveFrom: "", leaveTo: "", leaveReason: "" }).unwrap();
      setMessage("ছুটির সময়সূচি মুছে দেওয়া হয়েছে");
    } catch (error) { setMessage(apiErrorMessage(error, "ছুটির তথ্য মুছতে পারেনি")); }
  }

  async function downloadWeek() {
    if (!exportRef.current) return;
    try {
      const url = await toPng(exportRef.current, { backgroundColor: "#ffffff", pixelRatio: 2 });
      const anchor = document.createElement("a"); anchor.download = "teacher-week-routine.png"; anchor.href = url; anchor.click();
    } catch { setMessage("সাপ্তাহিক রুটিনের ছবি তৈরি করা যায়নি"); }
  }

  function printWeek() {
    const popup = window.open("", "_blank", "width=1000,height=800");
    if (!popup || !exportRef.current) { setMessage("প্রিন্ট উইন্ডো খোলা যায়নি; browser-এর popup অনুমতি দিন"); return; }
    const safe = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
    const daysHtml = DAYS.map((name, index) => {
      const entries = classes.filter((entry) => entry.day === index).sort((a, b) => a.start.localeCompare(b.start));
      return `<section class="day"><h2>${safe(name)} <small>(${entries.length})</small></h2>${entries.length ? entries.map((entry) => `<article><b>${safe(entry.start)}–${safe(entry.end)} · ${safe(entry.title)}</b><p>${safe(entry.batch)} · শিক্ষাবর্ষ ${safe(entry.academicSession ?? "")} · ${safe(entry.year ?? "")} · শাখা ${safe(entry.section ?? "—")}</p><small>${safe(entry.room)} · ${safe(entry.type === "lab" ? "ল্যাব" : entry.type === "practical" ? "ব্যবহারিক" : "ক্লাস")}</small></article>`).join("") : "<p class='empty'>ক্লাস নেই</p>"}</section>`;
    }).join("");
    popup.document.write(`<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>সাপ্তাহিক শিক্ষক রুটিন</title><link rel="stylesheet" href="/fonts/hind-siliguri/400.css"><link rel="stylesheet" href="/fonts/hind-siliguri/700.css"><style>body{font-family:"Hind Siliguri",sans-serif;color:#243b4d;padding:24px}h1{text-align:center;font-size:22px;margin:0 0 20px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.day{break-inside:avoid;border:1px solid #ccd8df;border-radius:8px;padding:10px}.day h2{font-size:15px;margin:0 0 8px;border-bottom:1px solid #e5ebef;padding-bottom:6px}.day h2 small{color:#687d8b;font-weight:400}.day article{border-left:3px solid #16835c;padding:5px 8px;margin:7px 0;background:#f7faf8}.day article p{margin:3px 0;font-size:12px}.day article small,.empty{color:#627583;font-size:11px}.empty{margin:5px}@media print{body{padding:0}.day{page-break-inside:avoid}}</style></head><body><h1>কুড়িগ্রাম সরকারি কলেজ · ${safe(teacher.name)} · সাপ্তাহিক রুটিন</h1><div class="grid">${daysHtml}</div></body></html>`);
    popup.document.close(); popup.focus(); popup.print();
  }

  return <div className="teacher-dashboard-panel">
    <section className="card teacher-work-summary">
      <div className="card-head"><div><small>নিজের কাজের সারাংশ</small><h2>এই সপ্তাহের পরিকল্পনা</h2></div><CalendarDays size={20}/></div>
      <div className="teacher-work-stats"><div><span>সাপ্তাহিক ক্লাস</span><strong>{bn(classes.length)}</strong></div><div><span>সাপ্তাহিক ক্লাসঘণ্টা</span><strong>{bn(weekHours)}</strong></div><div><span>আজ শেষ হয়েছে</span><strong>{bn(completeCount)} / {bn(todayClasses.length)}</strong></div><div><span>এই মাসের অভ্যন্তরীণ পরীক্ষা</span><strong>{bn(upcomingExams)}</strong></div></div>
      <p className="teacher-attendance-note">সাধারণ ক্লাসে শিক্ষার্থীদের উপস্থিতি নেওয়া হয় না। রুটিন থেকে ক্লাস শুরু করলে আপনার হাজিরা নথিভুক্ত হবে।</p>
    </section>

    <section className={`live-class-alert ${liveClasses.length ? "active" : ""}`} aria-live="polite">
      <div className="live-class-alert-heading"><Clock3 size={20}/><div><small>আপনার ক্লাসের বর্তমান অবস্থা</small><h2>এখন চলমান ক্লাস</h2></div><strong>{bn(liveClasses.length)}টি</strong></div>
      {liveClasses.length ? <div className="live-class-alert-list">{liveClasses.map((entry) => {
        const session = statuses.get(entry.id);
        const startedAt = session?.startedAt ? new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" }).format(new Date(session.startedAt)) : "";
        return <article key={entry.id}><span className="live-class-pulse"/><strong>{entry.title}</strong><span>কক্ষ {session?.roomOverride || entry.room}</span><small>{entry.start}–{entry.end}{startedAt ? ` · শুরু ${startedAt}` : ""}{minutes(entry.end) <= today.minute ? " · সময় পেরিয়েছে, ক্লাস শেষ করুন" : ""}</small></article>;
      })}</div> : <p>এখন আপনার কোনো ক্লাস চলমান নেই। নির্ধারিত সময়ে “উপস্থিতি দিয়ে ক্লাস শুরু” চাপলে এখানে দেখা যাবে।</p>}
    </section>

    <section className="card teacher-week-section">
      <div className="card-head"><div><small>ব্যক্তিগত সাপ্তাহিক রুটিন</small><h2>{teacher.name}-এর পুরো সপ্তাহ</h2></div><div className="teacher-export-actions"><button className="outline-button" onClick={() => void downloadWeek()}><Download size={16}/> ছবি নামান</button><button className="outline-button" onClick={printWeek}>পিডিএফ / মুদ্রণ</button><button className="outline-button" onClick={() => onNavigate("routine")}>রুটিন দেখুন</button></div></div>
      <div className="weekly-routine-grid teacher-week-grid" ref={exportRef}>{DAYS.map((name, index) => {
        const entries = classes.filter((entry) => entry.day === index).sort((a, b) => a.start.localeCompare(b.start));
        return <section className="weekly-routine-day" key={name}><div className="weekly-routine-day-head"><h3>{name}</h3><small>{bn(entries.length)}টি ক্লাস</small></div>{entries.length ? entries.map((entry) => <article className="teacher-week-item" key={entry.id}><strong>{entry.start}–{entry.end}</strong><b>{entry.title}</b><small>{entry.batch} · {entry.room}</small><small>শিক্ষাবর্ষ {entry.academicSession} · {entry.year} · শাখা {entry.section}</small></article>) : <p className="weekly-routine-empty">ক্লাস নেই</p>}</section>;
      })}</div>
    </section>

    <div className="two-col teacher-notices-grid">
      <section className="card"><div className="card-head"><div><small>বিভাগ ও কলেজ</small><h2>ঘোষণা ও নোটিশ</h2></div><Megaphone size={20}/></div>{announcements.slice(0, 4).length ? announcements.slice(0, 4).map((item) => <article className="teacher-notice" key={item.id}><span className={`badge ${item.pinned ? "orange" : "blue"}`}>{item.pinned ? "গুরুত্বপূর্ণ" : item.category}</span><strong>{item.title}</strong><small>{item.body}</small></article>) : <p className="muted-text">এখনো কোনো ঘোষণা নেই।</p>}<button className="link-button" onClick={() => onNavigate("announcements")}>সব ঘোষণা দেখুন</button></section>
      <section className="card"><div className="card-head"><div><small>রুটিন পরিবর্তন ও সতর্কতা</small><h2>আমার ক্লাসের আপডেট</h2></div><Bell size={20}/></div>{isError && <div className="teacher-alert-error"><span>আপডেট লোড হয়নি।</span><button className="outline-button" onClick={() => void refetch()}>আবার চেষ্টা করুন</button></div>}{data.alerts.length ? data.alerts.slice(0, 6).map((item) => <article className="teacher-notice" key={item.id}><strong>{item.title}</strong><small>{item.body}</small><time>{new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}</time></article>) : <p className="muted-text">এখনো কোনো রুটিন পরিবর্তনের বার্তা নেই।</p>}</section>
    </div>

      <section className="card teacher-profile-section">
      <div className="card-head"><div><small>শিক্ষক পরিচিতি</small><h2>যোগাযোগ ও ছুটির অবস্থা</h2></div><UserRound size={20}/></div>
      <div className="teacher-profile-summary"><span><b>{teacher.name}</b><small>{teacher.designation} · {teacher.department}</small></span><span className={`badge ${leaveActive || teacher.employmentStatus === "leave" ? "orange" : "green"}`}>{leaveActive || teacher.employmentStatus === "leave" ? "ছুটিতে" : teacher.employmentStatus === "newly_joined" ? "নবযোগদান" : "কর্মরত"}</span></div>
      <div className="teacher-profile-details"><span>ইমেইল <b>{teacher.email || "যুক্ত নেই"}</b></span><span>ফোন <b>{teacher.phone || "যুক্ত নেই"}</b></span><span>শিক্ষক কোড <b>{teacher.code || "—"}</b></span><span>জেলা <b>{teacher.district || "—"}</b></span><span>যোগদানের তারিখ <b>{teacher.joiningDate || "—"}</b></span><span>চাকরিকাল <b>{service ? `${bn(service.years)} বছর ${bn(service.months)} মাস` : "—"}</b></span><span>বর্তমান পদায়ন <b>{teacher.postingInfo || "—"}</b></span></div>
      <form className="teacher-leave-form" key={`${teacher.leaveFrom ?? ""}-${teacher.leaveTo ?? ""}`} onSubmit={(event) => void saveLeave(event)}><strong>ছুটিতে থাকলে সময়সূচি জানান</strong><div className="form-row"><label>শুরু<input name="leaveFrom" type="date" defaultValue={teacher.leaveFrom} required/></label><label>শেষ<input name="leaveTo" type="date" defaultValue={teacher.leaveTo} required/></label></div><label>কারণ<input name="leaveReason" maxLength={400} defaultValue={teacher.leaveReason} placeholder="ঐচ্ছিক"/></label><div className="teacher-leave-actions"><button className="primary" disabled={saving}>ছুটির তথ্য সংরক্ষণ</button>{teacher.leaveFrom && <button type="button" className="outline-button" disabled={saving} onClick={() => void clearLeave()}>ছুটির সময়সূচি মুছুন</button>}</div>{teacher.leaveFrom && <small className="muted-text">বর্তমান তথ্য: {teacher.leaveFrom} – {teacher.leaveTo} · {teacher.leaveReason || "কারণ দেওয়া হয়নি"}</small>}</form>
    </section>
    {message && <p className="teacher-dashboard-message" role="status">{message}</p>}
  </div>;
}

// Today's class controls live at the top of RoleDashboard.
