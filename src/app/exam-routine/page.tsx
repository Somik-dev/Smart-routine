import { Suspense } from "react";
import SmartRoutine from "../client";
import { publicPageMetadata } from "@/lib/seo";
export const metadata = publicPageMetadata("পরীক্ষার রুটিন", "কুড়িগ্রাম সরকারি কলেজের প্রকাশিত পরীক্ষার সময়সূচি, তারিখ, সময় ও কক্ষ দেখুন।", "/exam-routine");

export default function Page() {
  return <Suspense fallback={<div className="page-loading">পরীক্ষার রুটিন লোড হচ্ছে…</div>}><SmartRoutine initialTab="exam-routine"/></Suspense>;
}
