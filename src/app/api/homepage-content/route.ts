import { NextRequest, NextResponse } from "next/server";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeHomepageContent } from "@/lib/homepage-content";
import { validAdminEditPin } from "@/lib/admin-pin";
import { writeAdminAudit } from "@/lib/admin-audit";

function validPin(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}

export async function GET() {
  const saved = await db.collection("homepage_settings").findOne({ key: "home" });
  return NextResponse.json(normalizeHomepageContent(saved?.content), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const { user, role } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু ওয়েবসাইটের তথ্য পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !user || !validPin(request)) return NextResponse.json({ error: "Admin ও সঠিক PIN প্রয়োজন" }, { status: 403 });

  const body = await request.text();
  if (body.length > 200_000) return NextResponse.json({ error: "লেখার পরিমাণ অনেক বেশি" }, { status: 413 });
  let content: unknown;
  try { content = JSON.parse(body); } catch { return NextResponse.json({ error: "লেখার তথ্য পড়া যায়নি" }, { status: 400 }); }

  const normalized = normalizeHomepageContent(content);
  await db.collection("homepage_settings").updateOne(
    { key: "home" },
    { $set: { key: "home", content: normalized, updatedAt: new Date() } },
    { upsert: true },
  );
  await writeAdminAudit({ actorId: user.id, action: "update", entity: "system", entityId: "homepage:home", summary: "হোমপেজের লেখা আপডেট", undoable: false });
  return NextResponse.json({ ok: true, content: normalized });
}
