import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { assignRoleProfile } from "@/lib/role-profiles";

export async function POST(request: NextRequest) {
  const user = await currentUser();
  const expectedEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const expectedCode = process.env.ADMIN_SETUP_CODE;
  if (!user || !expectedEmail || user.email.toLowerCase() !== expectedEmail || !expectedCode)
    return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  const { code } = await request.json().catch(() => ({}));
  const supplied = Buffer.from(String(code ?? "")), expected = Buffer.from(expectedCode);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
    return NextResponse.json({ error: "সেটআপ কোড ভুল" }, { status: 403 });
  await assignRoleProfile("admin", { id: user.id, email: user.email, name: user.name });
  return NextResponse.json({ ok: true });
}
