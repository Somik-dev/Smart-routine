import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { GridFSBucket, ObjectId } from "mongodb";
import { NextRequest, NextResponse } from "next/server";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { defaultSiteImages, siteImageSlots } from "@/lib/site-images";
import { validAdminEditPin } from "@/lib/admin-pin";
import { writeAdminAudit } from "@/lib/admin-audit";

const maxBytes = 8 * 1024 * 1024;

function validPin(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}

function imageMime(bytes: Buffer) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function GET() {
  const docs = await db.collection("site_image_slots").find().toArray();
  const byKey = new Map(docs.map((doc) => [doc.key, doc]));
  return NextResponse.json(defaultSiteImages.map((image) => {
    const doc = byKey.get(image.key);
    return doc?.fileId instanceof ObjectId ? {
      ...image, url: `/api/site-images/${doc.fileId.toString()}`,
      alt: typeof doc.alt === "string" ? doc.alt : image.alt, isDefault: false,
    } : image;
  }), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const { user, role } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু ওয়েবসাইটের ছবি পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !user || !validPin(request)) return NextResponse.json({ error: "Admin ও সঠিক PIN প্রয়োজন" }, { status: 403 });

  const form = await request.formData().catch(() => null);
  const key = form?.get("slot");
  const file = form?.get("file");
  const alt = String(form?.get("alt") ?? "").trim();
  if (typeof key !== "string" || !siteImageSlots.some((slot) => slot.key === key)) return NextResponse.json({ error: "ছবির জায়গা সঠিক নয়" }, { status: 400 });
  if (!(file instanceof File) || !file.size || file.size > maxBytes) return NextResponse.json({ error: "সর্বোচ্চ ৮ MB-এর ছবি দিন" }, { status: 400 });
  if (alt.length < 5 || alt.length > 180) return NextResponse.json({ error: "ছবির বর্ণনা ৫–১৮০ অক্ষরের মধ্যে দিন" }, { status: 400 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = imageMime(bytes);
  if (!mime) return NextResponse.json({ error: "শুধু JPEG, PNG বা WebP ছবি দিন" }, { status: 400 });

  const bucket = new GridFSBucket(db, { bucketName: "site_images" });
  const upload = bucket.openUploadStream(`${key}-${Date.now()}`, { metadata: { contentType: mime } });
  await pipeline(Readable.from(bytes), upload);
  const collection = db.collection("site_image_slots");
  const previous = await collection.findOneAndUpdate(
    { key },
    { $set: { key, fileId: upload.id, alt, updatedAt: new Date() } },
    { upsert: true, returnDocument: "before" },
  );
  if (previous?.fileId instanceof ObjectId) await bucket.delete(previous.fileId).catch(() => undefined);
  await writeAdminAudit({ actorId: user.id, action: "update", entity: "system", entityId: `site_image:${key}`, summary: `ওয়েবসাইটের ছবি আপডেট: ${key}`, undoable: false });
  return NextResponse.json({ ok: true, url: `/api/site-images/${upload.id.toString()}` });
}
