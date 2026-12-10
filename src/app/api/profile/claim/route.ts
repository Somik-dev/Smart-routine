import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_COLLECTIONS, type AppRole } from "@/lib/role-profiles";

const schema = z.object({ activationCode: z.string().trim().regex(/^[A-F0-9]{16}$/i) });
const claimableRoles: AppRole[] = ["teacher", "department_head", "admin"];

export async function POST(request: NextRequest) {
  const { user, role } = await currentRole();
  if (!user) return NextResponse.json({ error: "আগে email ও password দিয়ে account তৈরি বা login করুন" }, { status: 401 });
  if (role !== "pending") return NextResponse.json({ error: "এই account ইতিমধ্যে একটি role profile-এর সঙ্গে যুক্ত" }, { status: 409 });

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "১৬ অক্ষরের setup code দিন" }, { status: 400 });

  const codeHash = createHash("sha256").update(parsed.data.activationCode.toUpperCase()).digest("hex");
  const now = new Date();
  const matches = await Promise.all(claimableRoles.map(async (profileRole) => {
    const collectionName = ROLE_COLLECTIONS[profileRole];
    const profile = await db.collection(collectionName).findOne({
      userId: { $exists: false },
      activationCodeHash: codeHash,
      activationExpiresAt: { $gt: now },
    });
    return { profileRole, collectionName, profile };
  }));
  const found = matches.filter((match) => match.profile);
  if (found.length !== 1) return NextResponse.json({ error: "setup code মেলেনি বা মেয়াদ শেষ। যিনি code দিয়েছেন তাঁর সঙ্গে যোগাযোগ করুন।" }, { status: 400 });

  const match = found[0];
  const email = user.email.trim().toLowerCase();
  if (match.profileRole === "admin" && match.profile?.invitedEmail !== email) return NextResponse.json({ error: "এই Admin আমন্ত্রণ অন্য email-এর জন্য তৈরি" }, { status: 403 });
  const alreadyUsed = await db.collection(match.collectionName).findOne({ email, userId: { $exists: true } });
  if (alreadyUsed) return NextResponse.json({ error: "এই email অন্য account-এ যুক্ত" }, { status: 409 });

  const result = await db.collection(match.collectionName).updateOne({
    _id: match.profile!._id,
    userId: { $exists: false },
    activationCodeHash: codeHash,
    activationExpiresAt: { $gt: now },
  }, {
    $set: { userId: user.id, email, accountLinkedAt: now, updatedAt: now },
    $unset: { activationCodeHash: "", activationExpiresAt: "" },
  });
  if (!result.modifiedCount) return NextResponse.json({ error: "এই profile অন্য account-এ যুক্ত হয়ে গেছে" }, { status: 409 });
  return NextResponse.json({ ok: true, role: match.profileRole });
}
