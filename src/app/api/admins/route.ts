import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAdminAudit } from "@/lib/admin-audit";
import { validAdminEditPin } from "@/lib/admin-pin";

function validPin(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}

function newCode() {
  const code = randomBytes(8).toString("hex").toUpperCase();
  return { code, hash: createHash("sha256").update(code).digest("hex") };
}

export async function GET() {
  const { role } = await currentRole();
  if (role !== "admin") return NextResponse.json({ error: "Admin অনুমতি প্রয়োজন" }, { status: 403 });
  const records = await db.collection("admins").find({}, { projection: { name: 1, email: 1, invitedEmail: 1, userId: 1, disabledAt: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(200).toArray();
  return NextResponse.json(records.map((record) => ({
    id: record._id.toString(), name: String(record.name ?? "Admin"), email: String(record.email ?? record.invitedEmail ?? ""),
    active: !!record.userId && !record.disabledAt, pending: !record.userId && !record.disabledAt, disabled: !!record.disabledAt,
    createdAt: record.createdAt,
  })));
}

export async function POST(request: NextRequest) {
  const { role, user } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু account-এর অবস্থা পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !user || !validPin(request)) return NextResponse.json({ error: "Admin অনুমতি ও PIN প্রয়োজন" }, { status: 403 });
  const schema = z.object({ name: z.string().trim().min(2).max(120), email: z.email().trim().toLowerCase() });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "নাম ও email দিন" }, { status: 400 });
  const existing = await db.collection("admins").findOne({ $or: [{ invitedEmail: parsed.data.email }, { email: parsed.data.email }] });
  if (existing) return NextResponse.json({ error: "এই email-এর Admin profile আগে থেকেই আছে" }, { status: 409 });
  const { code, hash } = newCode();
  const now = new Date();
  const profile = { name: parsed.data.name, email: "", invitedEmail: parsed.data.email, activationCodeHash: hash, activationExpiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), createdAt: now, updatedAt: now };
  const result = await db.collection("admins").insertOne(profile);
  await writeAdminAudit({ actorId: user.id, action: "create", entity: "admin", entityId: result.insertedId.toString(), summary: `Admin invitation তৈরি: ${parsed.data.email}`, after: { _id: result.insertedId, ...profile } });
  return NextResponse.json({ ok: true, activationCode: code }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { role, user } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু account-এর অবস্থা পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !user || !validPin(request)) return NextResponse.json({ error: "Admin অনুমতি ও PIN প্রয়োজন" }, { status: 403 });
  const schema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i), action: z.enum(["disable", "enable", "rotate-code"]) });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Admin profile বা action সঠিক নয়" }, { status: 400 });
  const _id = new ObjectId(parsed.data.id);
  const admins = db.collection("admins");
  const profile = await admins.findOne({ _id });
  if (!profile) return NextResponse.json({ error: "Admin profile পাওয়া যায়নি" }, { status: 404 });
  const now = new Date();

  if (parsed.data.action === "rotate-code") {
    if (profile.userId) return NextResponse.json({ error: "সক্রিয় account-এর setup code বদলানো যায় না" }, { status: 409 });
    const { code, hash } = newCode();
    await admins.updateOne({ _id }, { $set: { activationCodeHash: hash, activationExpiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), updatedAt: now } });
    await writeAdminAudit({ actorId: user.id, action: "update", entity: "admin", entityId: parsed.data.id, summary: `Admin setup code বদলেছেন: ${String(profile.invitedEmail ?? "")}`, undoable: false });
    return NextResponse.json({ ok: true, activationCode: code });
  }

  if (parsed.data.action === "disable") {
    if (profile.userId && !profile.disabledAt && await admins.countDocuments({ userId: { $exists: true }, disabledAt: { $exists: false } }) <= 1) return NextResponse.json({ error: "শেষ সক্রিয় Admin বন্ধ করা যাবে না। আগে আরেকজন Admin সক্রিয় করুন।" }, { status: 409 });
    await admins.updateOne({ _id }, { $set: { disabledAt: now, updatedAt: now } });
    await writeAdminAudit({ actorId: user.id, action: "update", entity: "admin", entityId: parsed.data.id, summary: `Admin access বন্ধ: ${String(profile.email || profile.invitedEmail || profile.name || "")}`, before: profile, after: { ...profile, disabledAt: now, updatedAt: now } });
    return NextResponse.json({ ok: true });
  }

  if (!profile.disabledAt) return NextResponse.json({ error: "এই Admin account আগে থেকেই সক্রিয়" }, { status: 409 });
  const before = profile;
  await admins.updateOne({ _id }, { $unset: { disabledAt: "" }, $set: { updatedAt: now } });
  const after: Record<string, unknown> = { ...profile, updatedAt: now };
  delete after.disabledAt;
  await writeAdminAudit({ actorId: user.id, action: "update", entity: "admin", entityId: parsed.data.id, summary: `Admin access আবার চালু: ${String(profile.email || profile.invitedEmail || profile.name || "")}`, before, after });
  return NextResponse.json({ ok: true });
}
