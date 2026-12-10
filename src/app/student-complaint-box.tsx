"use client";

import { useState } from "react";
import { MessageSquareWarning, Send } from "lucide-react";

export default function StudentComplaintBox({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/student-complaints", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, message }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "অভিযোগ জমা হয়নি");
      setMessage("");
      setNotice("অভিযোগ Admin-এর কাছে পাঠানো হয়েছে।");
    } catch (error) { setNotice(error instanceof Error ? error.message : "অভিযোগ জমা হয়নি। আবার চেষ্টা করুন।"); }
    finally { setSaving(false); }
  }

  return <section className="card student-complaint-box" id="student-complaint">
    <div className="card-head"><div><small>শিক্ষার্থী সহায়তা</small><h2>অভিযোগ বা সমস্যা জানান</h2></div><MessageSquareWarning size={21}/></div>
    <p className="muted-text">আপনার অভিযোগ Admin dashboard-এ যাবে। ব্যক্তিগত তথ্য বা password লিখবেন না।</p>
    <form onSubmit={(event) => void submit(event)}><label htmlFor="student-complaint-message">সমস্যার বিবরণ</label><textarea id="student-complaint-message" value={message} onChange={(event) => setMessage(event.target.value)} minLength={10} maxLength={2000} rows={4} required placeholder="কোন তথ্য বা সেবায় সমস্যা হয়েছে?"/><div className="student-complaint-actions"><small>{message.length} / ২০০০</small><button className="primary" disabled={saving || message.trim().length < 10}><Send size={16}/>{saving ? "পাঠানো হচ্ছে…" : "Admin-কে পাঠান"}</button></div></form>
    {notice && <p className="student-complaint-notice" role="status">{notice}</p>}
  </section>;
}
