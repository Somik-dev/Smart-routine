import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { validAdminEditPin } from "@/lib/admin-pin";
import { writeAdminAudit } from "@/lib/admin-audit";
import { departmentKey, ensureDepartmentCatalog, getRegisteredDepartmentName } from "@/lib/departments";
import { z } from "zod";

function setupCode() {
  const code = randomBytes(8).toString("hex").toUpperCase();
  return { code, hash: createHash("sha256").update(code).digest("hex") };
}

function validPin(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}

export async function GET() {
  const { role } = await currentRole();
  if (role !== "admin") return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  const heads = await db.collection("department_heads").find({}, { projection: { name: 1, email: 1, department: 1, teacherId: 1, userId: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(100).toArray();
  const teacherIds = heads.map((head) => String(head.teacherId ?? "")).filter((id): id is string => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  const teachers = teacherIds.length ? await db.collection("teachers").find({ _id: { $in: teacherIds } }, { projection: { name: 1 } }).toArray() : [];
  const teacherNames = new Map(teachers.map((teacher) => [teacher._id.toString(), String(teacher.name ?? "")]));
  return NextResponse.json(heads.map((item) => ({ id: item._id.toString(), name: item.name, teacherId: item.teacherId ? String(item.teacherId) : "", teacherName: teacherNames.get(String(item.teacherId ?? "")) || item.name, email: item.userId ? item.email : "", department: item.department, activated: !!item.userId })));
}

export async function POST(request: NextRequest) {
  const { user, role } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু বিভাগীয় access পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !validPin(request)) return NextResponse.json({ error: "অনুমতি নেই বা PIN ভুল" }, { status: 403 });
  const schema = z.object({ teacherId: z.string().regex(/^[a-f\d]{24}$/i), department: z.string().trim().min(2).max(100) });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "বিভাগ ও শিক্ষক বাছুন" }, { status: 400 });
  await ensureDepartmentCatalog();
  const department = parsed.data.department.trim().normalize("NFC");
  const teacher = await db.collection("teachers").findOne({ _id: new ObjectId(parsed.data.teacherId), isDemo: { $ne: true } }, { projection: { name: 1, department: 1, userId: 1, email: 1 } });
  if (!teacher) return NextResponse.json({ error: "শিক্ষক তালিকায় profile পাওয়া যায়নি" }, { status: 404 });
  const registeredDepartment = await getRegisteredDepartmentName(department);
  if (!registeredDepartment) return NextResponse.json({ error: "বিভাগের তালিকা থেকে বিভাগ বাছুন" }, { status: 400 });
  if (departmentKey(String(teacher.department ?? "")) !== departmentKey(department)) return NextResponse.json({ error: "নির্বাচিত শিক্ষক এই বিভাগের নন" }, { status: 400 });
  const normalizedDepartment = String(teacher.department ?? registeredDepartment);
  const name = String(teacher.name ?? "");
  const duplicate = await db.collection("department_heads").findOne({ $or: [{ teacherId: parsed.data.teacherId }, { name, department: normalizedDepartment }] });
  if (duplicate) return NextResponse.json({ error: "এই শিক্ষক আগে থেকেই বিভাগীয় প্রধান হিসেবে যুক্ত" }, { status: 409 });
  const { code, hash } = setupCode();
  const now = new Date();
  const linkedAccount = typeof teacher.userId === "string" && !!teacher.userId;
  const profile = {
    name,
    email: linkedAccount && typeof teacher.email === "string" ? teacher.email : "",
    department: normalizedDepartment,
    teacherId: parsed.data.teacherId,
    ...(linkedAccount ? { userId: teacher.userId, accountLinkedAt: now } : { activationCodeHash: hash, activationExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) }),
    createdAt: now,
    updatedAt: now,
  };
  const result = await db.collection("department_heads").insertOne(profile);
  await writeAdminAudit({ actorId: user!.id, action: "create", entity: "system", entityId: `department_head:${result.insertedId.toString()}`, summary: `${normalizedDepartment} বিভাগের বিভাগীয় প্রধানের profile তৈরি`, undoable: false });
  return NextResponse.json({ ok: true, ...(linkedAccount ? { activated: true } : { activationCode: code }) }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const { user, role } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু বিভাগীয় access পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !validPin(request)) return NextResponse.json({ error: "অনুমতি নেই বা PIN ভুল" }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const id = typeof body.id === "string" ? body.id : "";
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "বিভাগীয় প্রধান profile পাওয়া যায়নি" }, { status: 400 });
  const profile = await db.collection("department_heads").findOne({ _id: new ObjectId(id) });
  if (!profile) return NextResponse.json({ error: "বিভাগীয় প্রধান profile পাওয়া যায়নি" }, { status: 404 });
  if (body.action === "update") {
    const parsed = z.object({ teacherId: z.string().regex(/^[a-f\d]{24}$/i).optional(), department: z.string().trim().min(2).max(100).optional() }).safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "বিভাগ বা শিক্ষক বাছাই সঠিক নয়" }, { status: 400 });
    if (profile.userId && parsed.data.department) {
      const registeredDepartment = await getRegisteredDepartmentName(parsed.data.department);
      if (!registeredDepartment) return NextResponse.json({ error: "বিভাগের তালিকা থেকে বিভাগ বাছুন" }, { status: 400 });
      const oldProfile = { ...profile };
      await db.collection("department_heads").updateOne({ _id: profile._id }, { $set: { department: registeredDepartment, updatedAt: new Date() } });
      await writeAdminAudit({ actorId: user!.id, action: "update", entity: "system", entityId: `department_head:${id}`, summary: `সক্রিয় বিভাগীয় প্রধানের বিভাগ পরিবর্তন: ${String(profile.department ?? "")} → ${registeredDepartment}`, before: oldProfile, after: { ...oldProfile, department: registeredDepartment }, undoable: false });
      return NextResponse.json({ ok: true });
    }
    if (!parsed.data.teacherId) return NextResponse.json({ error: "শিক্ষক বাছুন" }, { status: 400 });
    const teacher = await db.collection("teachers").findOne({ _id: new ObjectId(parsed.data.teacherId), isDemo: { $ne: true } }, { projection: { name: 1, department: 1, userId: 1, email: 1 } });
    if (!teacher) return NextResponse.json({ error: "শিক্ষক profile পাওয়া যায়নি" }, { status: 404 });
    if (profile.userId && teacher.userId !== profile.userId) return NextResponse.json({ error: "সক্রিয় account-এর সঙ্গে যুক্ত শিক্ষক বদলানো যাবে না। আগে account ও teacher profile-এর দায়িত্ব হালনাগাদ করুন।" }, { status: 409 });
    const department = String(teacher.department ?? "").normalize("NFC");
    const duplicate = await db.collection("department_heads").findOne({ _id: { $ne: profile._id }, $or: [{ teacherId: parsed.data.teacherId }, { name: String(teacher.name ?? ""), department }] });
    if (duplicate) return NextResponse.json({ error: "এই শিক্ষক ইতিমধ্যে বিভাগীয় প্রধান হিসেবে যুক্ত" }, { status: 409 });
    const oldProfile = { ...profile };
    const now = new Date();
    const linkedAccount = typeof profile.userId === "string" && !!profile.userId;
    let activationCode: string | undefined;
    const update: Record<string, unknown> = { name: String(teacher.name ?? ""), department, teacherId: parsed.data.teacherId, updatedAt: now };
    if (linkedAccount && typeof teacher.email === "string") update.email = teacher.email;
    if (!linkedAccount) {
      const setup = setupCode(); activationCode = setup.code;
      update.activationCodeHash = setup.hash;
      update.activationExpiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    }
    await db.collection("department_heads").updateOne({ _id: profile._id }, { $set: update });
    await writeAdminAudit({ actorId: user!.id, action: "update", entity: "system", entityId: `department_head:${id}`, summary: `${department} বিভাগের বিভাগীয় প্রধানের profile হালনাগাদ`, before: oldProfile, after: update, undoable: false });
    return NextResponse.json({ ok: true, ...(activationCode ? { activationCode } : {}) });
  }
  if (profile.userId) return NextResponse.json({ error: "এই account ইতিমধ্যে সক্রিয়" }, { status: 409 });
  const { code, hash } = setupCode();
  const now = new Date();
  await db.collection("department_heads").updateOne({ _id: profile._id, userId: { $exists: false } }, { $set: { activationCodeHash: hash, activationExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), updatedAt: now } });
  await writeAdminAudit({ actorId: user!.id, action: "update", entity: "system", entityId: `department_head:${id}`, summary: `${String(profile.department ?? "")} বিভাগের বিভাগীয় প্রধানের activation code নতুন করে তৈরি`, undoable: false });
  return NextResponse.json({ ok: true, activationCode: code });
}

export async function DELETE(request: NextRequest) {
  const { user, role } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু বিভাগীয় access পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !validPin(request)) return NextResponse.json({ error: "অনুমতি নেই বা PIN ভুল" }, { status: 403 });
  const parsed = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "বিভাগীয় প্রধান profile পাওয়া যায়নি" }, { status: 400 });
  const collection = db.collection("department_heads");
  const profile = await collection.findOne({ _id: new ObjectId(parsed.data.id) });
  if (!profile) return NextResponse.json({ error: "বিভাগীয় প্রধান profile পাওয়া যায়নি" }, { status: 404 });
  await collection.deleteOne({ _id: profile._id });
  await writeAdminAudit({ actorId: user!.id, action: "delete", entity: "system", entityId: `department_head:${parsed.data.id}`, summary: `${String(profile.department ?? "")} বিভাগের বিভাগীয় প্রধানের access সরানো`, before: profile, undoable: false });
  return NextResponse.json({ ok: true });
}
