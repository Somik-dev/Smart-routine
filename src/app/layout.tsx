import type { Metadata } from "next";
import { Suspense } from "react";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/700.css";
import "./globals.css";
import "./overlake-theme.css";
import StoreProvider from "@/lib/store/provider";
import ToastViewport from "./toast-viewport";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: { default: "কুড়িগ্রাম সরকারি কলেজ | স্মার্ট রুটিন", template: "%s | কুড়িগ্রাম সরকারি কলেজ" },
  description: "কুড়িগ্রাম সরকারি কলেজের ক্লাস ও পরীক্ষার রুটিন দেখুন, প্রকাশিত ফলাফল খুঁজুন এবং একাডেমিক ঘোষণা পড়ুন।",
  applicationName: "কুড়িগ্রাম সরকারি কলেজ স্মার্ট রুটিন",
  openGraph: { type: "website", locale: "bn_BD", siteName: "কুড়িগ্রাম সরকারি কলেজ", title: "কুড়িগ্রাম সরকারি কলেজ | স্মার্ট রুটিন", description: "ক্লাস ও পরীক্ষার রুটিন, ফলাফল এবং একাডেমিক ঘোষণা এক জায়গায়।" },
  twitter: { card: "summary", title: "কুড়িগ্রাম সরকারি কলেজ | স্মার্ট রুটিন", description: "ক্লাস ও পরীক্ষার রুটিন, ফলাফল এবং একাডেমিক ঘোষণা এক জায়গায়।" },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="bn"><body><a className="skip-link" href="#main-content">মূল কনটেন্টে যান</a><ToastViewport/><Suspense fallback={<div className="app-loading" role="status">লোড হচ্ছে…</div>}><StoreProvider>{children}</StoreProvider></Suspense></body></html>;
}
