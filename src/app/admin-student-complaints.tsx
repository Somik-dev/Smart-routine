"use client";

import { useEffect, useState } from "react";
import { Inbox, RefreshCw } from "lucide-react";

type Complaint = { id: string; studentName: string; department: string; batch: string; roll: string; academicSession: string; message: string; status: string; createdAt: string };
export default function AdminStudentComplaints() {
  const [rows, setRows] = useState<Complaint[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  async function refresh() {
    setLoading(true); setMessage("");
    try { const response = await fetch("/api/student-complaints", { cache: "no-store" }); const result = await response.json(); if (!response.ok) throw new Error(result.error ?? "অভিযোগ লোড হয়নি"); setRows(result); }
    catch (error) { setMessage(error instanceof Error ? error.message : "অভিযোগ লোড হয়নি"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);
  return <section className="card admin-student-complaints"><div className="card-head"><div><small>শিক্ষার্থী সহায়তা</small><h2><Inbox size={19}/> অভিযোগের তালিকা <span className="badge orange">{rows.length}</span></h2></div><button className="outline-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15}/> হালনাগাদ</button></div>
    {message && <p className="muted-text" role="alert">{message}</p>}
    {loading && !rows.length ? <p className="muted-text">অভিযোগ আনা হচ্ছে…</p> : rows.length ? <div className="admin-complaint-list">{rows.map((row) => <article key={row.id}><div><strong>{row.studentName} · রোল {row.roll}</strong><small>{row.department} · {row.batch} · শিক্ষাবর্ষ {row.academicSession} · {new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(row.createdAt))}</small></div><p>{row.message}</p></article>)}</div> : !message && <p className="muted-text">এখনো কোনো অভিযোগ জমা হয়নি।</p>}
  </section>;
}
