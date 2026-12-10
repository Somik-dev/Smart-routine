import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { headers } from "next/headers";
import { db } from "./db";
import { sendPasswordResetOTP } from "./email";
import type { AppRole } from "./role-profiles";

export const auth = betterAuth({
  database: mongodbAdapter(db),
  emailAndPassword: { enabled: true },
  plugins: [emailOTP({
    otpLength: 6,
    expiresIn: 300,
    allowedAttempts: 3,
    storeOTP: "hashed",
    disableSignUp: true,
    sendVerificationOTP: async ({ email, otp, type }) => {
      if (type !== "forget-password") return;
      const normalizedEmail = email.trim().toLowerCase();
      const [admin, teacher, departmentHead] = await Promise.all([
        db.collection("admins").findOne({ email: normalizedEmail, userId: { $exists: true }, disabledAt: { $exists: false } }, { projection: { _id: 1 } }),
        db.collection("teachers").findOne({ email: normalizedEmail, userId: { $exists: true } }, { projection: { _id: 1 } }),
        db.collection("department_heads").findOne({ email: normalizedEmail, userId: { $exists: true } }, { projection: { _id: 1 } }),
      ]);
      if (!admin && !teacher && !departmentHead) return;
      await sendPasswordResetOTP(normalizedEmail, otp);
    },
  })],
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [
    process.env.BETTER_AUTH_URL,
    ...(process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",") ?? []),
  ].map((origin) => origin?.trim()).filter((origin): origin is string => Boolean(origin)),
});

export async function currentUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

export async function currentRole(): Promise<{
  user: Awaited<ReturnType<typeof currentUser>>;
  role: AppRole | "guest" | "pending";
  department: string;
  batch: string;
}> {
  const user = await currentUser();
  if (!user) return { user: null, role: "guest" as const, department: "", batch: "" };
  const [admin, head, teacher] = await Promise.all([
    db.collection("admins").findOne({ userId: user.id, disabledAt: { $exists: false } }),
    db.collection("department_heads").findOne({ userId: user.id }),
    db.collection("teachers").findOne({ userId: user.id }),
  ]);
  const profile = admin ?? head ?? teacher;
  if (profile) {
    const role: AppRole = admin ? "admin" : head ? "department_head" : "teacher";
    return { user, role, department: typeof profile.department === "string" ? profile.department : "", batch: typeof profile.batch === "string" ? profile.batch : "" };
  }

  const studentProfile = await db.collection("students").findOne({ userId: user.id }, { projection: { _id: 1 } });
  if (studentProfile) return { user, role: "guest" as const, department: "", batch: "" };

  return { user, role: "pending" as const, department: "", batch: "" };
}
