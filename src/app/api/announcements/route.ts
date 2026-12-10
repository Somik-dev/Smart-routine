import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAdminAudit } from "@/lib/admin-audit";
import { validAdminEditPin } from "@/lib/admin-pin";

const schema = z.object({ title: z.string().trim().min(3).max(200), body: z.string().trim().min(3).max(5000), category: z.enum(["সাধারণ", "ক্লাস", "পরীক্ষা", "ভর্তি"]), pinned: z.boolean() });
function allowed(request: NextRequest, role: string) { return role === "department_head"; }

export async function GET() {
  const items = await db.collection("announcements").find().sort({ pinned: -1, createdAt: -1 }).limit(100).toArray();
  return NextResponse.json(items.map((item) => ({ ...item, id: item._id.toString(), _id: undefined })));
}

export async function POST(request: NextRequest) {
  const { user, role, department } = await currentRole();
  if (!user || !allowed(request, role)) return NextResponse.json({ error: role === "admin" ? "Admin PIN প্রয়োজন" : "অনুমতি নেই" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const announcement = { ...parsed.data, ...(role === "department_head" ? { department } : {}), createdAt: new Date() };
  const result = await db.collection("announcements").insertOne(announcement);
  await writeAdminAudit({ actorId: user.id, action: "create", entity: "announcement", entityId: result.insertedId.toString(), summary: `ঘোষণা প্রকাশ: ${announcement.title}`, after: { ...announcement, _id: result.insertedId } });
  return NextResponse.json({ id: result.insertedId.toString() }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { role, department, user } = await currentRole();
  if (!allowed(request, role)) return NextResponse.json({ error: role === "admin" ? "Admin PIN প্রয়োজন" : "অনুমতি নেই" }, { status: 403 });
  const { id, data } = await request.json().catch(() => ({}));
  if (!ObjectId.isValid(id ?? "")) return NextResponse.json({ error: "ভুল ID" }, { status: 400 });
  const parsed = schema.safeParse(data);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const old = await db.collection("announcements").findOne({ _id: new ObjectId(id) });
  if (!old) return NextResponse.json({ error: "ঘোষণাটি পাওয়া যায়নি" }, { status: 404 });
  if (role === "department_head" && old.department !== department) return NextResponse.json({ error: "শুধু নিজের বিভাগের ঘোষণা সম্পাদনা করতে পারবেন" }, { status: 403 });
  const updated = { ...parsed.data, updatedAt: new Date() };
  await db.collection("announcements").updateOne({ _id: new ObjectId(id) }, { $set: updated });
  await writeAdminAudit({ actorId: user!.id, action: "update", entity: "announcement", entityId: id, summary: `ঘোষণা সম্পাদনা: ${parsed.data.title}`, before: old, after: { ...old, ...updated } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const { role, department, user } = await currentRole();
  if (!allowed(request, role)) return NextResponse.json({ error: role === "admin" ? "Admin PIN প্রয়োজন" : "অনুমতি নেই" }, { status: 403 });
  const { id } = await request.json().catch(() => ({}));
  if (!ObjectId.isValid(id ?? "")) return NextResponse.json({ error: "ভুল ID" }, { status: 400 });
  const old = await db.collection("announcements").findOne({ _id: new ObjectId(id) });
  if (!old) return NextResponse.json({ error: "ঘোষণাটি পাওয়া যায়নি" }, { status: 404 });
  if (role === "department_head" && old.department !== department) return NextResponse.json({ error: "শুধু নিজের বিভাগের ঘোষণা মুছতে পারবেন" }, { status: 403 });
  await db.collection("announcements").deleteOne({ _id: new ObjectId(id) });
  await writeAdminAudit({ actorId: user!.id, action: "delete", entity: "announcement", entityId: id, summary: `ঘোষণা মুছেছেন: ${String(old.title ?? "")}`, before: old });
  return NextResponse.json({ ok: true });
}
