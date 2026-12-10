"use client";

import { useEffect, useState } from "react";
import { Copy, KeyRound, Shield, UserPlus, UserRoundX } from "lucide-react";
import { confirmWithToast } from "@/lib/toast-notifications";

type AdminAccount = { id: string; name: string; email: string; active: boolean; pending: boolean; disabled: boolean };

export default function AdminAccountsPanel({ pin }: { pin: string }) {
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [setupCode, setSetupCode] = useState<{ email: string; code: string } | null>(null);

  async function refresh() {
    setLoading(true);
    try {
      const response = await fetch("/api/admins", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Admin তালিকা লোড হয়নি");
      setAccounts(result);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Admin তালিকা লোড হয়নি"); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, []);

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admins", { method: "POST", headers: { "Content-Type": "application/json", "x-edit-pin": pin }, body: JSON.stringify({ name: values.get("name"), email: values.get("email") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Admin invite তৈরি হয়নি");
      setSetupCode({ email: String(values.get("email")), code: result.activationCode });
      setMessage("Invite তৈরি হয়েছে। নির্দিষ্ট email-এ account খুলে এই code ব্যবহার করতে হবে।");
      form.reset();
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Admin invite তৈরি হয়নি"); }
    finally { setBusy(false); }
  }

  async function act(account: AdminAccount, action: "disable" | "enable" | "rotate-code") {
    const label = action === "disable" ? "Admin access বন্ধ" : action === "enable" ? "Admin access চালু" : "নতুন setup code তৈরি";
    if (action === "disable" && !await confirmWithToast(`${account.email}-এর Admin access বন্ধ করবেন?`)) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admins", { method: "PATCH", headers: { "Content-Type": "application/json", "x-edit-pin": pin }, body: JSON.stringify({ id: account.id, action }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? `${label} করা যায়নি`);
      if (result.activationCode) setSetupCode({ email: account.email, code: result.activationCode });
      setMessage(`${label} হয়েছে${result.activationCode ? "; code একবারই দেখা যাবে" : ""}`);
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : `${label} করা যায়নি`); }
    finally { setBusy(false); }
  }

  async function copyCode() {
    if (!setupCode) return;
    try { await navigator.clipboard.writeText(setupCode.code); setMessage("Setup code কপি হয়েছে; এটি নিরাপদে Admin-কে দিন।"); }
    catch { setMessage("Code কপি হয়নি; নিরাপদে হাতে লিখে দিন।"); }
  }

  const activeCount = accounts.filter((account) => account.active).length;
  return <section className="card admin-accounts-panel">
    <div className="card-head"><div><small>প্রবেশাধিকার</small><h2>Admin account পরিচালনা</h2></div><Shield size={20}/></div>
    <p className="muted-text">প্রথমে নতুন Admin invite করুন। তিনি নির্দিষ্ট email দিয়ে account খুলে setup code claim করলে access চালু হবে। দায়িত্ব হস্তান্তরের আগে নতুন Admin সক্রিয় হয়েছে নিশ্চিত করুন।</p>
    <form className="data-form admin-invite-form" onSubmit={create}>
      <div className="form-row"><label>নাম<input name="name" required minLength={2} maxLength={120} placeholder="Admin-এর নাম"/></label><label>যে email ব্যবহার করবেন<input name="email" type="email" required placeholder="name@example.com"/></label></div>
      <button className="primary" disabled={!pin || busy}><UserPlus size={16}/> Invite তৈরি</button>
    </form>
    {setupCode && <div className="student-setup-code"><div><small>{setupCode.email} · ৭ দিনের invite code</small><strong>{setupCode.code}</strong><span>একবারের code। শুধু এই email-এর account এটি claim করতে পারবে।</span></div><button className="outline-button" type="button" onClick={copyCode}><Copy size={16}/> কপি</button></div>}
    {message && <p className="admin-panel-message" role="status">{message}</p>}
    <div className="admin-account-list-head"><strong>Admin তালিকা</strong><button className="outline-button" type="button" disabled={loading || busy} onClick={() => void refresh()}>Refresh</button></div>
    {loading ? <p className="muted-text">তালিকা লোড হচ্ছে…</p> : accounts.length ? accounts.map((account) => <div className="admin-row" key={account.id}>
      <span className="admin-account-ident"><strong>{account.name}</strong><small>{account.email}</small></span>
      <span className={`badge ${account.active ? "green" : account.disabled ? "muted" : "blue"}`}>{account.active ? "সক্রিয়" : account.disabled ? "বন্ধ" : "Invite অপেক্ষায়"}</span>
      {account.pending && <button type="button" className="edit-button" disabled={busy || !pin} onClick={() => void act(account, "rotate-code")}><KeyRound size={15}/> নতুন code</button>}
      {account.active && <button type="button" className="edit-button" disabled={busy || !pin || activeCount <= 1} title={activeCount <= 1 ? "শেষ সক্রিয় Admin বন্ধ করা যাবে না" : "Admin access বন্ধ"} onClick={() => void act(account, "disable")}><UserRoundX size={15}/> access বন্ধ</button>}
      {account.disabled && <button type="button" className="edit-button" disabled={busy || !pin} onClick={() => void act(account, "enable")}><Shield size={15}/> access চালু</button>}
    </div>) : <p className="muted-text">Admin profile পাওয়া যায়নি। পরিবেশের ADMIN_EMAIL দিয়ে প্রথম Admin চালু করুন।</p>}
  </section>;
}
