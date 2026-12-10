"use client";

import SearchableSelect from "./searchable-select";
import { confirmWithToast } from "@/lib/toast-notifications";

import { useState } from "react";
import { Copy, KeyRound, Pencil, Trash2, UserPlus, Users, X } from "lucide-react";
import { apiErrorMessage, useCreateDepartmentHeadMutation, useDeleteDepartmentHeadMutation, useGetDepartmentHeadsQuery, useRotateDepartmentHeadCodeMutation, useUpdateDepartmentHeadMutation, type Department, type DepartmentHead } from "@/lib/store/api";
import type { Teacher } from "@/lib/models";

export default function MembersPanel({ pin, departments, teachers }: { pin: string; departments: Department[]; teachers: Teacher[] }) {
  const { data: heads = [], isLoading } = useGetDepartmentHeadsQuery();
  const [createDepartmentHead] = useCreateDepartmentHeadMutation();
  const [rotateDepartmentHeadCode] = useRotateDepartmentHeadCodeMutation();
  const [updateDepartmentHead, { isLoading: isUpdating }] = useUpdateDepartmentHeadMutation();
  const [deleteDepartmentHead, { isLoading: isDeleting }] = useDeleteDepartmentHeadMutation();
  const [message, setMessage] = useState("");
  const [setupCode, setSetupCode] = useState<{ name: string; code: string } | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedTeacher, setSelectedTeacher] = useState("");
  const [editingHead, setEditingHead] = useState<DepartmentHead | null>(null);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const department = String(fields.get("department") ?? "");
    try {
      const result = await createDepartmentHead({ teacherId: String(fields.get("teacherId") ?? ""), department, pin }).unwrap();
      const name = availableTeachers.find((teacher) => teacher.id === String(fields.get("teacherId")))?.name ?? "বিভাগীয় প্রধান";
      if (result.activationCode) {
        setSetupCode({ name, code: result.activationCode });
        setMessage("বিভাগীয় প্রধানের profile তৈরি হয়েছে। setup code-টি ব্যক্তিগতভাবে দিন।");
      } else {
        setSetupCode(null);
        setMessage("profile তৈরি হয়েছে। নির্বাচিত শিক্ষকের বিদ্যমান account-এ বিভাগীয় dashboard চালু হয়েছে।");
      }
      form.reset();
      setSelectedDepartment(""); setSelectedTeacher("");
    } catch (error) { setMessage(apiErrorMessage(error, "সংরক্ষণ করা যায়নি")); }
  }

  async function rotateCode(head: DepartmentHead) {
    try {
      const result = await rotateDepartmentHeadCode({ id: head.id, pin }).unwrap();
      if (result.activationCode) setSetupCode({ name: head.name, code: result.activationCode });
      setMessage("নতুন setup code তৈরি হয়েছে। ব্যক্তিগতভাবে দিন।");
    } catch (error) { setMessage(apiErrorMessage(error, "setup code তৈরি করা যায়নি")); }
  }

  function editHead(head: DepartmentHead) {
    setEditingHead(head);
    setSelectedDepartment(head.department);
    setSelectedTeacher(head.teacherId ?? "");
    setSetupCode(null);
  }

  async function updateHead(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingHead || !selectedTeacher) return;
    try {
      const result = await updateDepartmentHead(editingHead.activated
        ? { id: editingHead.id, department: selectedDepartment, pin }
        : { id: editingHead.id, teacherId: selectedTeacher, pin }).unwrap();
      const selected = availableTeachers.find((teacher) => teacher.id === selectedTeacher);
      if (result.activationCode) setSetupCode({ name: selected?.name ?? editingHead.name, code: result.activationCode });
      setMessage("বিভাগীয় প্রধানের profile হালনাগাদ হয়েছে।");
      setEditingHead(null); setSelectedDepartment(""); setSelectedTeacher("");
    } catch (error) { setMessage(apiErrorMessage(error, "profile হালনাগাদ করা যায়নি")); }
  }

  async function removeHead(head: DepartmentHead) {
    if (!await confirmWithToast(`${head.teacherName || head.name}-এর বিভাগীয় প্রধানের access সরাবেন?`)) return;
    try {
      await deleteDepartmentHead({ id: head.id, pin }).unwrap();
      if (editingHead?.id === head.id) { setEditingHead(null); setSelectedDepartment(""); setSelectedTeacher(""); }
      setMessage("বিভাগীয় প্রধানের profile সরানো হয়েছে।");
    } catch (error) { setMessage(apiErrorMessage(error, "profile সরানো যায়নি")); }
  }

  async function copyCode() {
    if (!setupCode) return;
    try { await navigator.clipboard.writeText(setupCode.code); setMessage("setup code কপি হয়েছে"); }
    catch { setMessage("কপি করা যায়নি; code-টি হাতে লিখে নিন"); }
  }

  const assignedTeacherIds = new Set(heads.map((head) => head.teacherId).filter((id): id is string => !!id));
  const availableTeachers = teachers.filter((teacher) => teacher.department === selectedDepartment && (!editingHead?.activated || teacher.id === editingHead.teacherId) && (!assignedTeacherIds.has(teacher.id) || teacher.id === editingHead?.teacherId) && !heads.some((head) => head.id !== editingHead?.id && head.name === teacher.name && head.department === teacher.department));
  const hasDepartmentTeachers = teachers.some((teacher) => teacher.department === selectedDepartment);

  return <section id="department-head-form" className="card members-panel">
    <div className="card-head"><div><small>বিভাগীয় প্রধান ও access</small><h2>বিভাগীয় প্রধান পরিচালনা</h2></div><UserPlus size={20}/></div>
    <p className="muted-text">আগে বিভাগ বাছুন, তারপর সেই বিভাগের শিক্ষক নির্বাচন করুন। নির্বাচিত শিক্ষকের নামেই profile হবে; setup code দিয়ে তিনি নিজে account চালু করবেন।</p>
    {message && <p className="notice" role="status">{message}</p>}
    {setupCode && <div className="student-setup-code"><div><small>{setupCode.name}-এর একবারের setup code</small><strong>{setupCode.code}</strong><span>৩০ দিনের মধ্যে ব্যবহার করতে হবে; একবার account যুক্ত হলে code বাতিল হবে।</span></div><button className="outline-button" type="button" onClick={copyCode}><Copy size={16}/> কপি</button></div>}
    {!editingHead && <form className="data-form" onSubmit={create}>
      <div className="form-row"><label>বিভাগ *<SearchableSelect name="department" value={selectedDepartment} onChange={(event) => { setSelectedDepartment(event.target.value); setSelectedTeacher(""); }} required><option value="">বিভাগ বাছুন</option>{departments.map((department) => <option value={department.name} key={department.id}>{department.name}</option>)}</SearchableSelect></label><label>শিক্ষক *<SearchableSelect name="teacherId" value={selectedTeacher} onChange={(event) => setSelectedTeacher(event.target.value)} required disabled={!selectedDepartment || !availableTeachers.length}><option value="">{!selectedDepartment ? "আগে বিভাগ বাছুন" : !hasDepartmentTeachers ? "আগে শিক্ষক profile তৈরি করুন" : availableTeachers.length ? "শিক্ষক বাছুন" : "শিক্ষক ইতিমধ্যে যুক্ত"}</option>{availableTeachers.map((teacher) => <option value={teacher.id} key={teacher.id}>{teacher.name}</option>)}</SearchableSelect></label></div>
      {!departments.length && <small>আগে “বিভাগ তৈরি ও পরিচালনা” অংশে বিভাগ যোগ করুন।</small>}
      <button className="primary" disabled={!pin || !selectedDepartment || !selectedTeacher}><UserPlus size={16}/> বিভাগীয় প্রধানের profile তৈরি</button>
    </form>}
    {editingHead && <form className="data-form" onSubmit={updateHead}><p className="muted-text">{editingHead.teacherName || editingHead.name}-এর profile সম্পাদনা · {editingHead.activated ? "সক্রিয় account-এর বিভাগ বদলাতে পারবেন; শিক্ষক account-এর সঙ্গে যুক্ত থাকবে।" : "বিভাগ পরিবর্তন করতে ওই বিভাগের শিক্ষক নির্বাচন করুন।"}</p><label>বিভাগ<SearchableSelect value={selectedDepartment} onChange={(event) => { setSelectedDepartment(event.target.value); if (!editingHead.activated) setSelectedTeacher(""); }} required>{departments.map((department) => <option value={department.name} key={department.id}>{department.name}</option>)}</SearchableSelect></label>{!editingHead.activated && <label>শিক্ষক<SearchableSelect value={selectedTeacher} onChange={(event) => setSelectedTeacher(event.target.value)} required><option value="">শিক্ষক বাছুন</option>{availableTeachers.map((teacher) => <option value={teacher.id} key={teacher.id}>{teacher.name}</option>)}</SearchableSelect></label>}<div className="toolbar-right"><button className="primary" disabled={!pin || isUpdating || (editingHead.activated ? selectedDepartment === editingHead.department : !selectedTeacher)}>পরিবর্তন সংরক্ষণ</button><button type="button" className="outline-button" onClick={() => { setEditingHead(null); setSelectedDepartment(""); setSelectedTeacher(""); }}><X size={15}/> বাতিল</button></div></form>}
    <div className="card-head"><div><small>সর্বশেষ ১০০টি</small><h2>বিভাগীয় প্রধানের তালিকা</h2></div><Users size={19}/></div>
    {isLoading ? <p className="muted-text">তালিকা লোড হচ্ছে…</p> : heads.length ? heads.map((head) => <div className="admin-row" key={head.id}><span><strong>{head.teacherName || head.name}</strong><small>{head.department} · {head.email || "email account চালু হয়নি"}</small></span><span className={`badge ${head.activated ? "green" : "blue"}`}>{head.activated ? "সক্রিয়" : "অপেক্ষায়"}</span>{!head.activated && <button className="edit-button" disabled={!pin} onClick={() => rotateCode(head)}><KeyRound size={15}/> code দিন</button>}<button type="button" className="edit-button" disabled={!pin} onClick={() => editHead(head)}><Pencil size={15}/> সম্পাদনা</button><button type="button" disabled={!pin || isDeleting} aria-label={`${head.name} মুছুন`} onClick={() => void removeHead(head)}><Trash2 size={17}/></button></div>) : <p className="muted-text">এখনো কোনো বিভাগীয় প্রধান যুক্ত হয়নি।</p>}
  </section>;
}
