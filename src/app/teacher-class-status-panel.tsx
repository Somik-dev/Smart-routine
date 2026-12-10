"use client";

import { useState } from "react";
import { Check, Clock3, DoorOpen, Play } from "lucide-react";
import { apiErrorMessage, useGetTeacherDashboardQuery, useUpdateTeacherDashboardMutation, type TeacherClassStatus } from "@/lib/store/api";
import { bangladeshNow, minutes, type ClassEntry } from "@/lib/models";

const bdDate = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const emptyDashboard = { classSessions: [], alerts: [] };

export default function TeacherClassStatusPanel({ classes, now, mode = "teacher" }: { classes: ClassEntry[]; now: Date; mode?: "teacher" | "department_head" }) {
  const { data = emptyDashboard, isError, refetch } = useGetTeacherDashboardQuery(undefined, { pollingInterval: 20000 });
  const [update, { isLoading: saving }] = useUpdateTeacherDashboardMutation();
  const [busyClass, setBusyClass] = useState("");
  const [message, setMessage] = useState("");
  const today = bangladeshNow(now);
  const date = bdDate(now);
  const todayClasses = classes.filter((entry) => entry.day === today.day).sort((a, b) => a.start.localeCompare(b.start));
  const statuses = new Map(data.classSessions.map((item) => [item.classId, item]));

  async function sendStatus(entry: ClassEntry, action: "start" | "finish" | "cancel" | "room-change", room = "", reason = "") {
    setBusyClass(entry.id);
    setMessage("");
    try {
      await update({ kind: "class-status", classId: entry.id, date, action, room, reason }).unwrap();
      setMessage(action === "start" ? "উপস্থিতি ও ক্লাস শুরুর তথ্য সংরক্ষিত হয়েছে" : action === "finish" ? "ক্লাস শেষ হিসেবে চিহ্নিত হয়েছে" : action === "cancel" ? "ক্লাস বাতিলের তথ্য জানানো হয়েছে" : "কক্ষ পরিবর্তনের তথ্য জানানো হয়েছে");
      return true;
    } catch (error) {
      setMessage(apiErrorMessage(error, "ক্লাসের অবস্থা সংরক্ষণ করা যায়নি"));
      return false;
    } finally {
      setBusyClass("");
    }
  }

  return <section className="card teacher-class-status-section">
    <div className="card-head"><div><small>{new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", weekday: "long" }).format(now)} · {today.clock12}</small><h2>আজকের ক্লাসের অবস্থা</h2></div><Clock3 size={20}/></div>
    <p className="muted-text">{mode === "department_head" ? "নিজের নির্ধারিত ক্লাসে উপস্থিতি দিতে সময় হলে শুরু করুন, ক্লাস শেষে শেষ হিসেবে চিহ্নিত করুন। অন্য শিক্ষকদের ক্লাস এখানে পরিবর্তন হবে না।" : "সময় হলে “উপস্থিতি দিয়ে ক্লাস শুরু” চাপুন। শুরু না হলে ক্লাস শেষ করা যাবে না; শেষ বা বাতিল ক্লাস আবার চালু করা যায় না।"}</p>
    {isError && <div className="teacher-alert-error"><span>ক্লাসের বর্তমান অবস্থা আনা যায়নি।</span><button type="button" className="outline-button" onClick={() => void refetch()}>আবার চেষ্টা করুন</button></div>}
    {message && <p className="teacher-dashboard-message" role="status">{message}</p>}
    {todayClasses.length ? <div className="teacher-class-status-list">{todayClasses.map((entry) => <TeacherClassRow key={entry.id} entry={entry} status={statuses.get(entry.id)} nowMinute={today.minute} busy={busyClass === entry.id || saving} onSend={sendStatus} roleMode={mode}/>)}</div> : <p className="muted-text">আজ কোনো ক্লাস নেই।</p>}
  </section>;
}

function TeacherClassRow({ entry, status, nowMinute, busy, onSend, roleMode }: { entry: ClassEntry; status?: TeacherClassStatus; nowMinute: number; busy: boolean; onSend: (entry: ClassEntry, action: "start" | "finish" | "cancel" | "room-change", room?: string, reason?: string) => Promise<boolean>; roleMode: "teacher" | "department_head" }) {
  const [mode, setMode] = useState<"" | "cancel" | "room-change">("");
  const [room, setRoom] = useState("");
  const [reason, setReason] = useState("");
  const current = status?.status ?? "scheduled";
  const canStart = nowMinute >= minutes(entry.start) && nowMinute < minutes(entry.end);
  const label = current === "in_progress" ? "এখন চলছে · উপস্থিত" : current === "completed" ? "শেষ" : current === "cancelled" ? "বাতিল" : "অপেক্ষায়";
  const roomLabel = status?.roomOverride || entry.room;

  return <article className="teacher-class-status-row">
    <div className="teacher-class-status-main"><span className="teacher-class-time">{entry.start}–{entry.end}</span><span className="teacher-class-status-title"><strong>{entry.title}</strong><small>{entry.batch} · শিক্ষাবর্ষ {entry.academicSession} · {entry.year} · শাখা {entry.section} · কক্ষ {roomLabel}</small></span><span className={`badge ${current === "completed" ? "green" : current === "cancelled" ? "muted" : current === "in_progress" ? "orange" : "blue"}`}>{label}</span></div>
    {status?.reason && <p className="teacher-class-reason">{status.reason}</p>}
    {current !== "cancelled" && current !== "completed" && <><div className="teacher-class-actions"><button type="button" className="outline-button" disabled={busy || current === "scheduled" && !canStart || current !== "in_progress" && nowMinute >= minutes(entry.end)} onClick={() => void onSend(entry, current === "in_progress" ? "finish" : "start")}>{current === "in_progress" ? <><Check size={15}/> ক্লাস শেষ</> : <><Play size={15}/> উপস্থিতি দিয়ে ক্লাস শুরু</>}</button>{roleMode === "teacher" && <><button type="button" className="outline-button" disabled={busy || nowMinute >= minutes(entry.end)} onClick={() => setMode(mode === "cancel" ? "" : "cancel")}>বাতিলের কারণ</button><button type="button" className="outline-button" disabled={busy || nowMinute >= minutes(entry.end)} onClick={() => setMode(mode === "room-change" ? "" : "room-change")}><DoorOpen size={15}/> কক্ষ বদল</button></>}</div>{current === "scheduled" && !canStart && <small className="muted-text">{nowMinute < minutes(entry.start) ? `ক্লাস শুরু হবে ${entry.start}-এ` : "নির্ধারিত সময় পেরিয়েছে; ক্লাস শুরু করা যাবে না"}</small>}</>}
    {mode && <form className="teacher-class-change-form" onSubmit={(event) => { event.preventDefault(); void onSend(entry, mode, room, reason).then((saved) => { if (saved) { setMode(""); setRoom(""); setReason(""); } }); }}>
      {mode === "room-change" && <label>নতুন কক্ষ<input value={room} onChange={(event) => setRoom(event.target.value)} maxLength={100} required/></label>}
      <label>{mode === "cancel" ? "ক্লাস বাতিলের কারণ" : "কক্ষ পরিবর্তনের কারণ"}<input value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={400} required/></label>
      <button className="primary" disabled={busy}>{mode === "cancel" ? "বাতিলের তথ্য জানান" : "কক্ষ পরিবর্তন জানান"}</button><button type="button" className="outline-button" onClick={() => setMode("")}>বন্ধ</button>
    </form>}
  </article>;
}
