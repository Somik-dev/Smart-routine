import { db } from "@/lib/db";

export function departmentKey(name: string) {
  return name.trim().normalize("NFC").toLocaleLowerCase();
}

export async function ensureDepartmentCatalog() {
  const departments = db.collection("departments");
  await departments.createIndex({ key: 1 }, { unique: true, name: "department_key_unique" });

  const [teachers, heads] = await Promise.all([
    db.collection("teachers").find({ isDemo: { $ne: true } }, { projection: { department: 1 } }).toArray(),
    db.collection("department_heads").find({}, { projection: { department: 1 } }).toArray(),
  ]);
  const names = [...new Map([...teachers, ...heads]
    .map((record) => typeof record.department === "string" ? record.department.trim().normalize("NFC") : "")
    .filter(Boolean)
    .map((name) => [departmentKey(name), name] as const)).values()];
  await Promise.all(names.map((name) => departments.updateOne(
    { key: departmentKey(name) },
    { $setOnInsert: { key: departmentKey(name), name, createdAt: new Date() } },
    { upsert: true },
  )));

  return departments.find({}, { projection: { name: 1 } }).sort({ name: 1 }).toArray();
}

export async function getRegisteredDepartmentName(name: string) {
  const record = await db.collection("departments").findOne({ key: departmentKey(name) }, { projection: { name: 1 } });
  return record && typeof record.name === "string" ? record.name : null;
}
