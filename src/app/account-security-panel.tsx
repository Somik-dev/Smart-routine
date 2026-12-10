"use client";

import { useState } from "react";
import { createAuthClient } from "better-auth/react";
import { KeyRound } from "lucide-react";

const authClient = createAuthClient();

export default function AccountSecurityPanel() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const currentPassword = String(values.get("currentPassword") ?? "");
    const newPassword = String(values.get("newPassword") ?? "");
    if (newPassword !== String(values.get("confirmPassword") ?? "")) return setMessage("নতুন গোপন সংকেত দুবার একইভাবে লিখুন।");
    setBusy(true); setMessage("");
    try {
      const result = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
      if (result.error) setMessage(result.error.message ?? "গোপন সংকেত বদলানো যায়নি।");
      else { form.reset(); setMessage("গোপন সংকেত পরিবর্তন হয়েছে। অন্য যন্ত্রে খোলা প্রবেশ বন্ধ করা হয়েছে।"); }
    } catch { setMessage("যোগাযোগ করা যায়নি। আবার চেষ্টা করুন।"); }
    finally { setBusy(false); }
  }
  return <section className="card account-security-panel" id="account-security-panel"><div className="card-head"><div><small>অ্যাকাউন্টের নিরাপত্তা</small><h2>গোপন সংকেত বদলান</h2></div><KeyRound size={20}/></div><p className="muted-text">বর্তমান গোপন সংকেত যাচাই করে নতুনটি দিন। অন্তত ৮ অক্ষর লিখুন।</p>{message && <p className="notice" role="status">{message}</p>}<form className="data-form" onSubmit={submit}><label>বর্তমান গোপন সংকেত<input name="currentPassword" type="password" autoComplete="current-password" required/></label><div className="form-row"><label>নতুন গোপন সংকেত<input name="newPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required/></label><label>নতুন গোপন সংকেত আবার লিখুন<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required/></label></div><button className="primary" disabled={busy}>{busy ? "বদলানো হচ্ছে…" : "গোপন সংকেত বদলান"}</button></form></section>;
}
