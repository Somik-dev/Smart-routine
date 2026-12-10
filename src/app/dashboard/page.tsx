import { Suspense } from "react";
import SmartRoutine from "../client";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Staff dashboard", robots: { index: false, follow: false } };
export default function Page() { return <Suspense fallback={<div className="page-loading">ড্যাশবোর্ড লোড হচ্ছে…</div>}><SmartRoutine initialTab="dashboard"/></Suspense>; }
