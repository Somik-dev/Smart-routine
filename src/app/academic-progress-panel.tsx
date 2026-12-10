"use client";

import SearchableSelect from "./searchable-select";
import { confirmWithToast } from "@/lib/toast-notifications";

import { useState } from "react";
import { apiErrorMessage, useCreateAcademicProgressTopicMutation, useDeleteAcademicProgressTopicMutation, useGetAcademicProgressQuery, useUpdateAcademicProgressTopicMutation, type AcademicProgressStatus, type AcademicProgressTopic } from "@/lib/store/api";
import type { ClassEntry, Teacher } from "@/lib/models";

type ProgressGroup = { key: string; title: string; subtitle: string; topics: AcademicProgressTopic[]; completed: number; percent: number };
const bn = (value: number) => new Intl.NumberFormat("bn-BD").format(value);
const statusText: Record<AcademicProgressStatus, string> = { planned: "পড়ানো বাকি", in_progress: "চলছে", completed: "শেষ" };

function courseKey(entry: ClassEntry, department: string) {
  return [department, entry.teacherId, entry.title, entry.level, entry.batch, entry.academicSession, entry.year, entry.section]
    .map((value) => String(value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase()).join("|");
}

function makeGroups(records: AcademicProgressTopic[], view: "course" | "teacher"): ProgressGroup[] {
  const grouped = new Map<string, AcademicProgressTopic[]>();
  for (const record of records) {
    const key = view === "course" ? record.courseKey : record.teacherId;
    grouped.set(key, [...(grouped.get(key) ?? []), record]);
  }
  return [...grouped.entries()].map(([key, topics]) => {
    const first = topics[0];
    const completed = topics.filter((item) => item.status === "completed").length;
    const subtitle = view === "course"
      ? `${first.department} · ${first.teacherName} · শিক্ষাবর্ষ ${first.academicSession} · ${first.year} · শাখা ${first.section}`
      : `${new Set(topics.map((item) => `${item.course} · ${item.year} · ${item.section}`)).size}টি বিষয় · ${first.department}`;
    return { key, title: view === "course" ? first.course : first.teacherName, subtitle, topics, completed, percent: topics.length ? Math.round(completed / topics.length * 100) : 0 };
  }).sort((a, b) => a.title.localeCompare(b.title, "bn"));
}

export default function AcademicProgressPanel({ role, department, teachers, classes, pin = "", onPinChange }: { role: "admin" | "department_head" | "teacher"; department: string; teachers: Teacher[]; classes: ClassEntry[]; pin?: string; onPinChange?: (value: string) => void }) {
  const { data = [], isLoading, isError, refetch } = useGetAcademicProgressQuery(undefined, { pollingInterval: 60000 });
  const [createTopic, { isLoading: creating }] = useCreateAcademicProgressTopicMutation();
  const [updateTopic] = useUpdateAcademicProgressTopicMutation();
  const [deleteTopic] = useDeleteAcademicProgressTopicMutation();
  const [classId, setClassId] = useState("");
  const [topicText, setTopicText] = useState("");
  const [view, setView] = useState<"course" | "teacher">("course");
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");

  const teacherMap = new Map(teachers.map((teacher) => [teacher.id, teacher]));
  const courseOptionsMap = new Map<string, { classId: string; label: string }>();
  for (const entry of classes) {
    const teacher = teacherMap.get(entry.teacherId);
    if (!teacher) continue;
    const key = courseKey(entry, teacher.department || department);
    if (!courseOptionsMap.has(key)) courseOptionsMap.set(key, {
      classId: entry.id,
      label: `${entry.title} · ${entry.level} · ${entry.year ?? "বর্ষ নেই"} · শিক্ষাবর্ষ ${entry.academicSession ?? "সেশন নেই"} · শাখা ${entry.section ?? "—"} · ${teacher.name}`,
    });
  }
  const courseOptions = [...courseOptionsMap.values()].sort((a, b) => a.label.localeCompare(b.label, "bn"));
  const groups = makeGroups(data, view);
  const completedCount = data.filter((record) => record.status === "completed").length;
  const inProgressCount = data.filter((record) => record.status === "in_progress").length;

  async function addTopic(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      await createTopic({ classId, topic: topicText, pin }).unwrap();
      setTopicText("");
      setMessage("পাঠ্যবিষয় যোগ হয়েছে");
    } catch (error) {
      setMessage(apiErrorMessage(error, "পাঠ্যবিষয় যোগ করা যায়নি"));
    }
  }

  async function changeStatus(record: AcademicProgressTopic, status: AcademicProgressStatus) {
    setBusyId(record.id);
    setMessage("");
    try {
      await updateTopic({ id: record.id, status, pin }).unwrap();
    } catch (error) {
      setMessage(apiErrorMessage(error, "অগ্রগতি বদলানো যায়নি"));
    } finally {
      setBusyId("");
    }
  }

  async function removeTopic(record: AcademicProgressTopic) {
    if (!await confirmWithToast(`“${record.topic}” পাঠ্যবিষয়টি মুছবেন?`)) return;
    setBusyId(record.id);
    setMessage("");
    try {
      await deleteTopic({ id: record.id, pin }).unwrap();
    } catch (error) {
      setMessage(apiErrorMessage(error, "পাঠ্যবিষয় মুছতে পারেনি"));
    } finally {
      setBusyId("");
    }
  }

  return <section className="card academic-progress-panel">
    <div className="card-head"><div><small>একাডেমিক অগ্রগতি · {role === "admin" ? "সারা কলেজ" : role === "teacher" ? "নিজের বিষয়" : department || "নিজের বিভাগ"}</small><h2>{role === "teacher" ? "আমার পাঠ্যসূচির অগ্রগতি" : "শিক্ষক ও বিষয়ভিত্তিক পাঠ্যসূচির অগ্রগতি"}</h2></div><span className="academic-progress-total">{bn(data.length)}টি পাঠ্যবিষয়</span></div>
    <p className="muted-text academic-progress-note">রুটিনে থাকা বিষয় বেছে পাঠ্যবিষয় যোগ করুন; অবস্থা বদলালে শিক্ষক ও বিষয়—দুই তালিকাতেই অগ্রগতি হালনাগাদ হবে।</p>
    {role === "admin" && <div className="pin-bar academic-progress-pin"><label>প্রশাসনিক সম্পাদনা পিন (কমপক্ষে ১২ অক্ষর)<input type="password" maxLength={64} value={pin} onChange={(event) => onPinChange?.(event.target.value)} placeholder="সার্ভার সেটিংসের পিন"/></label></div>}

    <form className="academic-progress-form" onSubmit={addTopic}>
      <label>বিষয় / ক্লাস<SearchableSelect value={classId} onChange={(event) => setClassId(event.target.value)} required disabled={!courseOptions.length}><option value="">{courseOptions.length ? "বিষয় বাছুন" : "আগে রুটিনে বিষয় যোগ করুন"}</option>{courseOptions.map((option) => <option value={option.classId} key={option.classId}>{option.label}</option>)}</SearchableSelect></label>
      <label>পাঠ্যবিষয়<input value={topicText} onChange={(event) => setTopicText(event.target.value)} minLength={2} maxLength={240} placeholder="যেমন: বাংলা সাহিত্যের মধ্যযুগ" required/></label>
      <button className="primary" disabled={!courseOptions.length || creating}>{creating ? "যোগ হচ্ছে…" : "পাঠ্যবিষয় যোগ করুন"}</button>
    </form>
    {message && <p className="academic-progress-message" role="status">{message}</p>}

    <div className="academic-progress-summary"><div><span>মোট পাঠ্যবিষয়</span><strong>{bn(data.length)}</strong></div><div><span>শেষ</span><strong>{bn(completedCount)}</strong></div><div><span>চলছে</span><strong>{bn(inProgressCount)}</strong></div><div><span>বাকি</span><strong>{bn(data.length - completedCount - inProgressCount)}</strong></div></div>
    <div className="academic-progress-tabs"><button className={view === "course" ? "selected" : ""} onClick={() => setView("course")}>বিষয় অনুযায়ী</button><button className={view === "teacher" ? "selected" : ""} onClick={() => setView("teacher")}>শিক্ষক অনুযায়ী</button></div>

    {isLoading ? <p className="muted-text">অগ্রগতি আনা হচ্ছে…</p> : isError ? <div className="academic-progress-error"><span>অগ্রগতির তথ্য পাওয়া যায়নি।</span><button className="outline-button" onClick={() => void refetch()}>আবার চেষ্টা করুন</button></div> : groups.length ? <div className="academic-progress-groups">{groups.map((group) => <details className="academic-progress-group" key={group.key}>
      <summary><div className="academic-progress-group-title"><strong>{group.title}</strong><b>{bn(group.percent)}%</b></div><progress max={100} value={group.percent} aria-label={`${group.title}: ${group.percent}% সম্পন্ন`}>{group.percent}%</progress><small>{group.subtitle} · শেষ {bn(group.completed)} / {bn(group.topics.length)}</small></summary>
      <div className="academic-progress-topics">{group.topics.map((record) => <div className="academic-progress-topic" key={record.id}>
        <span><strong>{record.topic}</strong><small>{view === "teacher" ? `${record.course} · ${record.year} · শিক্ষাবর্ষ ${record.academicSession} · শাখা ${record.section}` : `${record.level} · ${record.batch}`}</small></span>
        <SearchableSelect aria-label={`${record.topic}-এর অবস্থা`} value={record.status} disabled={busyId === record.id} onChange={(event) => void changeStatus(record, event.target.value as AcademicProgressStatus)}><option value="planned">{statusText.planned}</option><option value="in_progress">{statusText.in_progress}</option><option value="completed">{statusText.completed}</option></SearchableSelect>
        <button type="button" className="academic-progress-delete" aria-label={`${record.topic} মুছুন`} disabled={busyId === record.id} onClick={() => void removeTopic(record)}>মুছুন</button>
      </div>)}</div>
    </details>)}</div> : <div className="academic-progress-empty"><strong>এখনো কোনো পাঠ্যবিষয় যোগ হয়নি</strong><span>বিষয় বেছে প্রথম পাঠ্যবিষয় যোগ করুন।</span></div>}
  </section>;
}
