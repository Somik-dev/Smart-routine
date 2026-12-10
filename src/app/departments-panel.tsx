"use client";

import { useState } from "react";
import { Building2, Pencil, Plus, Trash2, X } from "lucide-react";
import { confirmWithToast } from "@/lib/toast-notifications";
import { apiErrorMessage, useCreateDepartmentMutation, useDeleteDepartmentMutation, useUpdateDepartmentMutation, type Department } from "@/lib/store/api";

export default function DepartmentsPanel({ pin, departments }: { pin: string; departments: Department[] }) {
  const [createDepartment, { isLoading }] = useCreateDepartmentMutation();
  const [updateDepartment, { isLoading: isUpdating }] = useUpdateDepartmentMutation();
  const [deleteDepartment, { isLoading: isDeleting }] = useDeleteDepartmentMutation();
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Department | null>(null);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name") ?? "").trim();
    try {
      await createDepartment({ name, pin }).unwrap();
      form.reset();
      setMessage("বিভাগ তৈরি হয়েছে। এখন teacher ও বিভাগীয় প্রধানের profile-এ এটি বেছে নিতে পারবেন।");
    } catch (error) {
      setMessage(apiErrorMessage(error, "বিভাগ তৈরি করা যায়নি"));
    }
  }

  async function update(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    try {
      await updateDepartment({ id: editing.id, name, pin }).unwrap();
      setEditing(null);
      setMessage("বিভাগের নাম হালনাগাদ হয়েছে; সংশ্লিষ্ট profile ও একাডেমিক তথ্যেও পরিবর্তন করা হয়েছে।");
    } catch (error) { setMessage(apiErrorMessage(error, "বিভাগ হালনাগাদ করা যায়নি")); }
  }

  async function remove(department: Department) {
    if (!await confirmWithToast(`“${department.name}” বিভাগটি মুছবেন? এই বিভাগে কোনো profile বা একাডেমিক তথ্য থাকলে মুছতে পারবেন না।`)) return;
    try {
      await deleteDepartment({ id: department.id, pin }).unwrap();
      if (editing?.id === department.id) setEditing(null);
      setMessage("বিভাগ মুছে ফেলা হয়েছে।");
    } catch (error) { setMessage(apiErrorMessage(error, "বিভাগ মুছতে পারেনি")); }
  }

  return <section id="departments-panel" className="card members-panel">
    <div className="card-head"><div><small>বিভাগের আলাদা তালিকা</small><h2>বিভাগ তৈরি ও পরিচালনা</h2></div><Building2 size={20}/></div>
    <p className="muted-text">প্রতিটি বিভাগের নাম একবার এখানে যোগ করুন। শিক্ষক ও বিভাগীয় প্রধান তৈরির সময় এই তালিকা থেকেই বিভাগ বাছাই হবে।</p>
    {message && <p className="notice" role="status">{message}</p>}
    <form className="data-form" onSubmit={create}>
      <div className="form-row"><label>নতুন বিভাগের নাম<input name="name" minLength={2} maxLength={100} required placeholder="যেমন: বাংলা"/></label><button className="primary" disabled={!pin || isLoading}><Plus size={16}/>{isLoading ? "সংরক্ষণ হচ্ছে…" : "বিভাগ যোগ করুন"}</button></div>
    </form>
    {editing && <form className="data-form" onSubmit={update}><label>বিভাগের নাম পরিবর্তন<input name="name" defaultValue={editing.name} minLength={2} maxLength={100} required/></label><div className="toolbar-right"><button className="primary" disabled={!pin || isUpdating}>পরিবর্তন সংরক্ষণ</button><button type="button" className="outline-button" onClick={() => setEditing(null)}><X size={15}/> বাতিল</button></div></form>}
    <div className="card-head"><div><small>মোট {departments.length}টি</small><h3>বিভাগের তালিকা</h3></div></div>
    {departments.length ? departments.map((department) => <div className="admin-row" key={department.id}><span><strong>{department.name}</strong><small>শিক্ষক ও বিভাগীয় প্রধানের profile-এ এই বিভাগ ব্যবহার হয়</small></span><button type="button" className="edit-button" disabled={!pin} onClick={() => setEditing(department)}><Pencil size={15}/> সম্পাদনা</button><button type="button" disabled={!pin || isDeleting} aria-label={`${department.name} বিভাগ মুছুন`} onClick={() => void remove(department)}><Trash2 size={17}/></button></div>) : <p className="muted-text">এখনো কোনো বিভাগ নেই। আগে একটি বিভাগ তৈরি করুন।</p>}
  </section>;
}
