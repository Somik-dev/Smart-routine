import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({ role: z.enum(["teacher", "department_head"]), activationCode: z.string().trim().regex(/^[A-F0-9]{16}$/i) });

export async function POST(request: NextRequest) {
  const { user, role } = await currentRole();
  if (!user) return NextResponse.json({ error: "আগে email ও password দিয়ে account তৈরি বা login করুন" }, { status: 401 });
  if (role !== "pending") return NextResponse.json({ error: "এই account ইতিমধ্যে একটি role profile-এর সঙ্গে যুক্ত" }, { status: 409 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "role ও ১৬ অক্ষরের setup code দিন" }, { status: 400 });

  const email = user.email.trim().toLowerCase();
  const collectionName = parsed.data.role === "teacher" ? "teachers" : "department_heads";
  const codeHash = createHash("sha256").update(parsed.data.activationCode.toUpperCase()).digest("hex");
  const profile = await db.collection(collectionName).findOne({ userId: { $exists: false }, activationCodeHash: codeHash });
  const now = new Date();
  if (!profile || !(profile.activationExpiresAt instanceof Date) || profile.activationExpiresAt <= now) {
    return NextResponse.json({ error: "setup code মেলেনি বা মেয়াদ শেষ। Admin-এর সঙ্গে যোগাযোগ করুন।" }, { status: 400 });
  }
  const sameRoleEmail = await db.collection(collectionName).findOne({ email, userId: { $exists: true } });
  if (sameRoleEmail) return NextResponse.json({ error: "এই email অন্য account-এ যুক্ত" }, { status: 409 });
  const result = await db.collection(collectionName).updateOne({
    _id: profile._id,
    userId: { $exists: false },
    activationCodeHash: codeHash,
    activationExpiresAt: { $gt: now },
  }, {
    $set: { userId: user.id, email, accountLinkedAt: now, updatedAt: now },
    $unset: { activationCodeHash: "", activationExpiresAt: "" },
  });
  if (!result.modifiedCount) return NextResponse.json({ error: "এই profile অন্য account-এ যুক্ত হয়ে গেছে" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
