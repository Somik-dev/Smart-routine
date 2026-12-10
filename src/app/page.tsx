import { Suspense } from "react";
import SmartRoutine from "./client";
import { publicPageMetadata } from "@/lib/seo";
export const metadata = publicPageMetadata("হোম", "ক্লাস ও পরীক্ষার রুটিন, ফলাফল এবং কুড়িগ্রাম সরকারি কলেজের একাডেমিক ঘোষণা এক জায়গায়।", "/");

export default function Page() {
  return <Suspense fallback={<div className="page-loading">রুটিন লোড হচ্ছে…</div>}><SmartRoutine /></Suspense>;
}
