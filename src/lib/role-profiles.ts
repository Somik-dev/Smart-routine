import { db } from "./db";

export type AppRole = "admin" | "department_head" | "teacher" | "student";

export const ROLE_COLLECTIONS: Record<AppRole, string> = {
  admin: "admins",
  department_head: "department_heads",
  teacher: "teachers",
  student: "students",
};

export async function assignRoleProfile(
  role: AppRole,
  user: { id: string; email: string; name: string },
  fields: Record<string, unknown> = {},
) {
  const collectionName = ROLE_COLLECTIONS[role];
  const collection = db.collection(collectionName);
  if (role === "teacher") {
    const teacher = await collection.findOne({ $or: [{ userId: user.id }, { email: user.email.toLowerCase() }] });
    if (!teacher) return false;
    await Promise.all(Object.values(ROLE_COLLECTIONS).filter((name) => name !== collectionName).map((name) => db.collection(name).updateMany({ userId: user.id }, { $unset: { userId: "" } })));
    await collection.updateOne({ _id: teacher._id }, { $set: { ...fields, userId: user.id, email: user.email } });
    return true;
  }

  await Promise.all(Object.values(ROLE_COLLECTIONS).filter((name) => name !== collectionName).map((name) => db.collection(name).updateMany({ userId: user.id }, { $unset: { userId: "" } })));
  await collection.updateOne(
    { userId: user.id },
    { $set: { userId: user.id, email: user.email, name: user.name, ...fields, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );
  return true;
}
