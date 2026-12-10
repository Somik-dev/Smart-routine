import { Suspense } from "react";
import SmartRoutine from "../client";
import { publicPageMetadata } from "@/lib/seo";
export const metadata = publicPageMetadata("ঘোষণা ও নোটিশ", "কুড়িগ্রাম সরকারি কলেজের সাম্প্রতিক একাডেমিক ঘোষণা ও নোটিশ পড়ুন।", "/announcements");
export default function Page() { return <Suspense fallback={<div className="page-loading">ঘোষণা লোড হচ্ছে…</div>}><SmartRoutine initialTab="announcements"/></Suspense>; }
