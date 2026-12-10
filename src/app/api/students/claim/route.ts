import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "শিক্ষার্থী account login বন্ধ। Program, session, roll ও registration number দিয়ে তথ্য খুঁজুন।" }, { status: 410 });
}
