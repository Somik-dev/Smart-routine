"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { confirmWithToast } from "@/lib/toast-notifications";

type AuditItem = { id: string; action: string; entity: string; entityId: string; summary: string; undoable: boolean; undoneAt: string | null; createdAt: string };

export default function AdminHistoryPanel({ pin }: { pin: string }) {
  const [items, setItems] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function refresh() {
    if (!pin) return;
    setLoading(true);
    try {
      const response = await fetch("/api/admin-audit", { headers: { "x-edit-pin": pin }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "History লোড হয়নি");
      setItems(result);
    } catch (error) { setMessage(error instanceof Error ? error.message : "History লোড হয়নি"); }
    finally { setLoading(false); }
  }

  useEffect(() => { if (pin) void refresh(); else setItems([]); }, [pin]);

  async function undo(item: AuditItem) {
    if (!await confirmWithToast(`“${item.summary}” কাজটি ফিরিয়ে নেবেন?`)) return;
    try {
      const response = await fetch("/api/admin-audit", { method: "POST", headers: { "Content-Type": "application/json", "x-edit-pin": pin }, body: JSON.stringify({ id: item.id }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "পরিবর্তন ফিরিয়ে নেওয়া যায়নি");
      setMessage("আগের তথ্য ফিরিয়ে আনা হয়েছে।");
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "পরিবর্তন ফিরিয়ে নেওয়া যায়নি"); }
  }

  return <details className="card admin-history-panel">
    <summary className="admin-history-summary"><span><small>নিরাপদ ব্যবস্থাপনা</small><strong>পরিবর্তনের ইতিহাস ও Undo</strong><em>সর্বশেষ ১০০টি পরিবর্তন</em></span><RotateCcw size={19}/></summary>
    {!pin ? <p className="muted-text">History দেখতে উপরের Admin PIN লিখুন।</p> : <>
      <div className="admin-account-list-head"><p className="muted-text">রুটিন, পরীক্ষা, ফলাফল, ঘোষণা, শিক্ষার্থী ও Admin access-সহ পরিচালনার পরিবর্তন এখানে দেখা যাবে। চিহ্নিত কাজগুলো ফিরিয়ে নেওয়া যাবে।</p><button className="outline-button" type="button" disabled={loading} onClick={() => void refresh()}>Refresh</button></div>
      {message && <p className="admin-panel-message" role="status">{message}</p>}
      {loading ? <p className="muted-text">History লোড হচ্ছে…</p> : items.length ? items.map((item) => <div className="admin-audit-row" key={item.id}>
        <span><strong>{item.summary}</strong><small>{new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(item.createdAt))}</small></span>
        {item.undoneAt ? <span className="badge muted">ফিরিয়ে নেওয়া হয়েছে</span> : item.undoable ? <button className="edit-button" type="button" onClick={() => void undo(item)}><RotateCcw size={15}/> Undo</button> : <span className="badge muted">শুধু ইতিহাস</span>}
      </div>) : <p className="muted-text">এখনো কোনো Admin activity নেই।</p>}
    </>}
  </details>;
}
