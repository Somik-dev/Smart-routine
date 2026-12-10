import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { departmentKey, ensureDepartmentCatalog } from "@/lib/departments";
import { validAdminEditPin } from "@/lib/admin-pin";
import { writeAdminAudit } from "@/lib/admin-audit";

export async function GET() {
  const { role } = await currentRole();
  if (role !== "admin") return NextResponse.json({ error: "Admin অনুমতি প্রয়োজন" }, { status: 403 });
  const records = await ensureDepartmentCatalog();
  return NextResponse.json(records.map((record) => ({ id: record._id.toString(), name: String(record.name) })), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const { role, user } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু বিভাগ পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !user || !validAdminEditPin(request.headers.get("x-edit-pin"))) return NextResponse.json({ error: "Admin অনুমতি ও PIN প্রয়োজন" }, { status: 403 });
  const schema = z.object({ name: z.string().trim().min(2).max(100) });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "বিভাগের নাম অন্তত ২ অক্ষরের দিন" }, { status: 400 });

  await ensureDepartmentCatalog();
  const name = parsed.data.name.normalize("NFC");
  const key = departmentKey(name);
  const collection = db.collection("departments");
  if (await collection.findOne({ key })) return NextResponse.json({ error: "এই বিভাগটি আগে থেকেই আছে" }, { status: 409 });
  const record = { key, name, createdAt: new Date(), updatedAt: new Date() };
  try {
    const result = await collection.insertOne(record);
    await writeAdminAudit({ actorId: user.id, action: "create", entity: "department", entityId: result.insertedId.toString(), summary: `বিভাগ তৈরি: ${name}`, after: { _id: result.insertedId, ...record }, undoable: false });
    return NextResponse.json({ id: result.insertedId.toString(), name }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) return NextResponse.json({ error: "এই বিভাগটি আগে থেকেই আছে" }, { status: 409 });
    throw error;
  }
}

export async function PATCH(request: NextRequest) {
  const { role, user } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু বিভাগ পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !user || !validAdminEditPin(request.headers.get("x-edit-pin"))) return NextResponse.json({ error: "Admin অনুমতি ও PIN প্রয়োজন" }, { status: 403 });
  const schema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i), name: z.string().trim().min(2).max(100) });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "বিভাগের সঠিক নাম দিন" }, { status: 400 });
  const collection = db.collection("departments");
  const old = await collection.findOne({ _id: new ObjectId(parsed.data.id) });
  if (!old) return NextResponse.json({ error: "বিভাগ পাওয়া যায়নি" }, { status: 404 });
  const name = parsed.data.name.normalize("NFC");
  const key = departmentKey(name);
  const duplicate = await collection.findOne({ key, _id: { $ne: old._id } });
  if (duplicate) return NextResponse.json({ error: "এই বিভাগটি আগে থেকেই আছে" }, { status: 409 });
  const oldName = String(old.name ?? "");
  if (oldName !== name) {
    const renames = ["teachers", "department_heads", "students", "exams", "announcements"];
    await Promise.all(renames.map((name) => db.collection(name).updateMany({ department: oldName }, { $set: { department: name, updatedAt: new Date() } })));
  }
  await collection.updateOne({ _id: old._id }, { $set: { name, key, updatedAt: new Date() } });
  await writeAdminAudit({ actorId: user.id, action: "update", entity: "department", entityId: old._id.toString(), summary: `বিভাগের নাম পরিবর্তন: ${oldName} → ${name}`, before: old, after: { ...old, name, key }, undoable: false });
  return NextResponse.json({ id: old._id.toString(), name });
}

export async function DELETE(request: NextRequest) {
  const { role, user } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু বিভাগ পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !user || !validAdminEditPin(request.headers.get("x-edit-pin"))) return NextResponse.json({ error: "Admin অনুমতি ও PIN প্রয়োজন" }, { status: 403 });
  const schema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "বিভাগ পাওয়া যায়নি" }, { status: 400 });
  const collection = db.collection("departments");
  const old = await collection.findOne({ _id: new ObjectId(parsed.data.id) });
  if (!old) return NextResponse.json({ error: "বিভাগ পাওয়া যায়নি" }, { status: 404 });
  const name = String(old.name ?? "");
  const usedIn = await Promise.all(["teachers", "department_heads", "students", "exams", "announcements"].map((collectionName) => db.collection(collectionName).countDocuments({ department: name })));
  if (usedIn.some((count) => count > 0)) return NextResponse.json({ error: "এই বিভাগে শিক্ষক, বিভাগীয় প্রধান, শিক্ষার্থী বা একাডেমিক তথ্য আছে। সেগুলো সরানোর পর বিভাগ মুছুন।" }, { status: 409 });
  await collection.deleteOne({ _id: old._id });
  await writeAdminAudit({ actorId: user.id, action: "delete", entity: "department", entityId: old._id.toString(), summary: `বিভাগ মুছে ফেলা: ${name}`, before: old, undoable: false });
  return NextResponse.json({ ok: true });
}
