import { Suspense } from "react";
import SmartRoutine from "../client";
import { publicPageMetadata } from "@/lib/seo";
export const metadata = publicPageMetadata("শিক্ষার্থী তথ্য খুঁজুন", "নিজের registration number ও roll দিয়ে শিক্ষার্থীর একাডেমিক তথ্য, রুটিন, পরীক্ষা ও প্রকাশিত ফলাফল খুঁজুন।", "/student-lookup");

export default function Page() {
  return <Suspense fallback={<div className="page-loading">শিক্ষার্থী তথ্য লোড হচ্ছে…</div>}><SmartRoutine initialTab="student-lookup"/></Suspense>;
}
