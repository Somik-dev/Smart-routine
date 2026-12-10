"use client";

import SearchableSelect from "./searchable-select";
import { confirmWithToast } from "@/lib/toast-notifications";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Megaphone, Pencil, Pin, Plus, Trash2 } from "lucide-react";
import { apiErrorMessage, useDeleteAnnouncementMutation, useGetAnnouncementsQuery, useSaveAnnouncementMutation } from "@/lib/store/api";

export default function Announcements({ role, pin, department = "" }: { role: string; pin: string; department?: string }) {
  const reduceMotion = useReducedMotion();
  const { data: items = [] } = useGetAnnouncementsQuery();
  const [saveAnnouncement] = useSaveAnnouncementMutation();
  const [deleteAnnouncement] = useDeleteAnnouncementMutation();
  const [editing, setEditing] = useState<(typeof items)[number] | null>(null), [message, setMessage] = useState("");
  const canManage = role === "department_head";
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const f = new FormData(form);
    const data = { title: String(f.get("title")), body: String(f.get("body")), category: String(f.get("category")), pinned: f.get("pinned") === "on" };
    try {
      await saveAnnouncement({ id: editing?.id, data, pin }).unwrap();
      setMessage("ঘোষণা সংরক্ষিত হয়েছে"); setEditing(null); form.reset();
    } catch (error) { setMessage(apiErrorMessage(error, "ঘোষণা সংরক্ষণ করা যায়নি")); }
  }
  async function remove(id: string) {
    if (!await confirmWithToast("ঘোষণাটি মুছে ফেলবেন?")) return;
    try { await deleteAnnouncement({ id, pin }).unwrap(); setMessage("ঘোষণাটি মুছে ফেলা হয়েছে"); }
    catch (error) { setMessage(apiErrorMessage(error, "ঘোষণাটি মুছতে পারেনি")); }
  }
  const canEdit = (item: (typeof items)[number]) => role === "department_head" && item.department === department;
  return <div><div className="page-header"><small>{role === "department_head" ? `${department} বিভাগের খবর` : "কলেজের সব খবর"}</small><h1>ঘোষণা ও নোটিশ</h1><p>{role === "department_head" ? "নিজের বিভাগের announcement প্রকাশ ও পরিচালনা করুন। অন্য বিভাগের এবং কলেজব্যাপী notice শুধু পর্যবেক্ষণ করুন।" : "ক্লাস, পরীক্ষা, ভর্তি ও সাধারণ বিজ্ঞপ্তি এখানে আলাদা করে দেখুন।"}</p></div>{message && <div className="notice" role="status">{message}<button onClick={() => setMessage("")}>×</button></div>}<div className={canManage ? "two-col announcements-layout" : "announcements-layout"}><section><div className="announcement-list">{items.length ? items.map((item, index) => <motion.article className="announcement-card" key={item.id} initial={reduceMotion ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : Math.min(index * 0.06, 0.24) }}><div className="announcement-head"><span className="announcement-icon"><Megaphone size={20}/></span><span className="badge blue">{item.category}</span>{item.department && <span className="badge muted">{item.department}</span>}{item.pinned && <span className="badge orange"><Pin size={12}/> গুরুত্বপূর্ণ</span>}</div><h2>{item.title}</h2><p>{item.body}</p><div className="announcement-foot"><time>{new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", year: "numeric", month: "long", day: "numeric" }).format(new Date(item.createdAt))}</time>{canEdit(item) && <span><button onClick={() => setEditing(item)} aria-label="সম্পাদনা"><Pencil size={17}/></button><button onClick={() => remove(item.id)} aria-label="মুছুন"><Trash2 size={17}/></button></span>}</div></motion.article>) : <div className="empty">এখনো কোনো ঘোষণা নেই।</div>}</div></section>{canManage && <section className="card"><div className="card-head"><div><small>{department}</small><h2>{editing ? "ঘোষণা সম্পাদনা" : "নতুন ঘোষণা"}</h2></div><Plus size={20}/></div><form key={editing?.id ?? "new"} className="data-form" onSubmit={save}><label>শিরোনাম<input name="title" defaultValue={editing?.title} required minLength={3}/></label><label>বিবরণ<textarea name="body" defaultValue={editing?.body} required minLength={3}/></label><label>ধরন<SearchableSelect name="category" defaultValue={editing?.category ?? "সাধারণ"}><option>সাধারণ</option><option>ক্লাস</option><option>পরীক্ষা</option><option>ভর্তি</option></SearchableSelect></label><label className="check-label"><input name="pinned" type="checkbox" defaultChecked={editing?.pinned}/> গুরুত্বপূর্ণ হিসেবে দেখান</label><button className="primary">{editing ? "পরিবর্তন সংরক্ষণ" : "ঘোষণা প্রকাশ"}</button>{editing && <button type="button" className="outline-button" onClick={() => setEditing(null)}>বাতিল</button>}</form></section>}</div></div>;
}
