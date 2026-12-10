import { Suspense } from "react";
import SmartRoutine from "../client";
import { publicPageMetadata } from "@/lib/seo";
export const metadata = publicPageMetadata("ক্লাস রুটিন", "দিন, শিক্ষক, বিভাগ ও বর্ষ অনুযায়ী কুড়িগ্রাম সরকারি কলেজের প্রকাশিত ক্লাস রুটিন খুঁজুন।", "/routine");
export default function Page() { return <Suspense fallback={<div className="page-loading">রুটিন লোড হচ্ছে…</div>}><SmartRoutine initialTab="routine"/></Suspense>; }
