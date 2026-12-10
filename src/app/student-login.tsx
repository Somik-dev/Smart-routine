"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";
import { ArrowLeft, GraduationCap, LogIn, UserPlus } from "lucide-react";
import { apiErrorMessage, useActivateAdminMutation, useClaimRoleProfileMutation, useGetAppDataQuery } from "@/lib/store/api";
import { useSiteImages } from "./use-site-images";

const authClient = createAuthClient({ plugins: [emailOTPClient()] });
type Mode = "create" | "activate" | "activate-admin" | "login" | "forget-password" | "reset-password";

export default function StudentLogin() {
  const picture = useSiteImages();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [accountEmail, setAccountEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { refetch: refreshSession } = useGetAppDataQuery("student-login");
  const [activateAdmin] = useActivateAdminMutation();
  const [claimRoleProfile] = useClaimRoleProfileMutation();
  const firstTime = mode !== "login";
  const accountFlow = mode === "login" || mode === "create";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setMessage("");

    try {
      if (mode === "forget-password") {
        const result = await authClient.emailOtp.requestPasswordReset({ email });
        if (result.error) {
          setMessage(result.error.message ?? "OTP পাঠানো যায়নি। আবার চেষ্টা করুন।");
          return;
        }
        setAccountEmail(email);
        setMode("reset-password");
        setMessage("এই email-এ account থাকলে OTP পাঠানো হয়েছে। inbox ও spam folder দেখুন।");
        return;
      }

      if (mode === "reset-password") {
        const result = await authClient.emailOtp.resetPassword({
          email: accountEmail,
          otp: String(form.get("otp") ?? "").trim(),
          password: String(form.get("newPassword") ?? ""),
        });
        if (result.error) {
          setMessage(result.error.message ?? "OTP যাচাই হয়নি। আবার চেষ্টা করুন।");
          return;
        }
        setMode("login");
        setMessage("নতুন password তৈরি হয়েছে। এখন email ও নতুন password দিয়ে লগইন করুন।");
        return;
      }

      if (mode === "create") {
        const result = await authClient.signUp.email({
          name: String(form.get("name") ?? "").trim(),
          email,
          password,
        });
        if (result.error) {
          setMessage(result.error.message ?? "Account তৈরি করা যায়নি");
          return;
        }
        setAccountEmail(email);
        const setupCode = String(form.get("activationCode") ?? "").trim();
        const { data: sessionData } = await refreshSession();
        if (sessionData?.canActivateAdmin) {
          try {
            await activateAdmin({ code: setupCode }).unwrap();
          } catch (error) {
            setMode("activate-admin");
            setMessage(apiErrorMessage(error, "Admin account চালু করা যায়নি"));
            return;
          }
          router.push("/dashboard");
          return;
        }
      } else if (mode === "login") {
        const result = await authClient.signIn.email({ email, password });
        if (result.error) {
          setMessage(result.error.message ?? "Email বা password সঠিক নয়");
          return;
        }

        const { data } = await refreshSession();
        if (!data) {
          setMessage("Account যাচাই করা যায়নি। আবার চেষ্টা করুন।");
          return;
        }
        if (data.role !== "pending" && data.role !== "guest") {
          router.push("/dashboard");
          return;
        }
        if (data.role === "guest" && data.user) {
          await authClient.signOut();
          router.push("/student-lookup");
          return;
        }
        setAccountEmail(data.user?.email ?? email);
        setMode(data.canActivateAdmin ? "activate-admin" : "activate");
        setMessage(data.canActivateAdmin ? "Admin setup code দিয়ে account চালু করুন।" : "Account তৈরি হয়েছে; এখন Admin বা বিভাগীয় প্রধানের দেওয়া setup code দিন।");
        return;
      }

      if (mode === "activate-admin") {
        try {
          await activateAdmin({ code: String(form.get("adminSetupCode") ?? "").trim() }).unwrap();
        } catch (error) {
          setMessage(apiErrorMessage(error, "Admin account চালু করা যায়নি"));
          return;
        }
        router.push("/dashboard");
        return;
      }

      const activationCode = String(form.get("activationCode") ?? "").trim().toUpperCase();
      try {
        await claimRoleProfile({ activationCode }).unwrap();
      } catch (error) {
        if (mode === "create") setMode("activate");
        setMessage(apiErrorMessage(error, "Profile যুক্ত করা যায়নি"));
        return;
      }
      router.push("/dashboard");
    } catch {
      setMessage("সংযোগ করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setBusy(false);
    }
  }

  const heading = mode === "login"
    ? "Email দিয়ে লগইন"
      : mode === "create"
      ? "প্রথমবার account চালু করুন"
      : mode === "activate-admin" ? "Admin account চালু করুন"
      : mode === "forget-password" ? "পাসওয়ার্ড reset করুন"
      : mode === "reset-password" ? "নতুন password তৈরি করুন" : "Profile চালু করুন";

  return <main id="main-content" tabIndex={-1} className="student-login-page">
    <header>
      <Link className="student-login-brand" href="/">
        <span><img src={picture("collegeLogo").url} alt="" width={48} height={48} decoding="async"/></span>
        <strong>কুড়িগ্রাম সরকারি কলেজ<small>স্মার্ট রুটিন</small></strong>
      </Link>
      <Link className="student-home-link" href="/"><ArrowLeft size={16}/> হোমে ফিরুন</Link>
    </header>

    <section className="student-login-card">
      <div className="student-login-icon"><GraduationCap size={29}/></div>
      <span className="eyebrow">শুধু Admin, শিক্ষক ও বিভাগীয় প্রধান</span>
      <h1>{heading}</h1>
      <p>শিক্ষার্থীদের account বা password প্রয়োজন নেই। তাঁরা program, session, class roll ও registration number দিয়ে নিজের academic তথ্য, batch routine ও পরীক্ষার সময়সূচি খুঁজবেন।</p>
      <Link className="student-search-link" href="/student-lookup"><GraduationCap size={17}/> শিক্ষার্থী তথ্য খুঁজুন</Link>

      {accountFlow && <div className="student-login-modes" role="tablist" aria-label="Account পদ্ধতি">
        <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "selected" : ""} onClick={() => { setMode("login"); setMessage(""); }}>
          <LogIn size={16}/> লগইন
        </button>
        <button type="button" role="tab" aria-selected={firstTime} className={firstTime ? "selected" : ""} onClick={() => { setMode("create"); setMessage(""); }}>
          <UserPlus size={16}/> প্রথমবার চালু
        </button>
      </div>}

      {message && <p className="notice" role="alert">{message}</p>}

      <form className="data-form" onSubmit={submit}>
        {mode === "create" && <label>আপনার পূর্ণ নাম<input name="name" autoComplete="name" required minLength={2}/></label>}
        {mode === "create" || mode === "login" || mode === "forget-password" ? <>
          <label>Email<input name="email" type="email" autoComplete="email" required/></label>
          {mode !== "forget-password" && <label>Password<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={8} maxLength={128}/></label>}
        </> : mode === "reset-password" ? <>
          <div className="student-login-hint"><strong>{accountEmail}</strong><br/>এই email-এ পাঠানো OTP দিন।</div>
          <label>Email OTP<input name="otp" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} pattern="[0-9]{6}" placeholder="৬ অঙ্কের OTP"/></label>
          <label>নতুন password<input name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></label>
        </> : <div className="student-login-hint"><strong>{accountEmail}</strong><br/>এই account-এ profile যুক্ত হবে।</div>}

        {mode === "create" && <>
          <label>Setup code<input name="activationCode" required autoComplete="off" placeholder="আপনাকে দেওয়া code"/></label>
          <small className="student-login-hint">শিক্ষক বা বিভাগীয় প্রধান Admin-এর কাছ থেকে code নেবেন। Admin account হলে নির্ধারিত Admin setup code দিন।</small>
        </>}
        {mode === "activate" && <>
          <label>Profile setup code<input name="activationCode" required minLength={16} maxLength={16} autoComplete="off" placeholder="১৬ অক্ষরের code"/></label>
          <small className="student-login-hint">এই code দিয়ে আপনার নির্দিষ্ট role profile যুক্ত হবে।</small>
        </>}
        {mode === "activate-admin" && <>
          <label>Admin setup code<input name="adminSetupCode" required autoComplete="off"/></label>
          <small className="student-login-hint">শুধু নির্ধারিত Admin email-এ এই code কাজ করবে।</small>
        </>}

        <button className="primary student-login-submit" disabled={busy}>
          {busy ? "যাচাই হচ্ছে…" : mode === "login" ? "লগইন করুন" : mode === "create" ? "Account তৈরি ও চালু করুন" : mode === "activate-admin" ? "Admin চালু করুন" : mode === "forget-password" ? "OTP পাঠান" : mode === "reset-password" ? "নতুন password সংরক্ষণ" : "Profile চালু করুন"}
        </button>
      </form>

      {mode === "login" && <button className="student-login-forgot" type="button" onClick={() => { setMode("forget-password"); setMessage(""); }}>পাসওয়ার্ড ভুলে গেছেন? Email OTP দিয়ে নতুন password তৈরি করুন</button>}
      {(mode === "forget-password" || mode === "reset-password") && <button className="student-login-forgot" type="button" onClick={() => { setMode("login"); setMessage(""); }}>লগইনে ফিরে যান</button>}

      <div className="student-login-foot">এই login শুধু কলেজের staff account-এর জন্য। শিক্ষার্থী profile বিভাগীয় প্রধান CSV / Excel বা form দিয়ে যোগ করবেন; শিক্ষার্থীরা public lookup ব্যবহার করবেন।</div>
    </section>
  </main>;
}
