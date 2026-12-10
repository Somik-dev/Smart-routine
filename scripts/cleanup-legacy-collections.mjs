import { MongoClient, ObjectId } from "mongodb";

if (!process.env.MONGODB_URI || !process.env.MONGODB_DB) throw new Error("Set MONGODB_URI and MONGODB_DB");

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
const roleCollections = {
  admin: "admins",
  department_head: "department_heads",
  teacher: "teachers",
  student: "students",
};
const demoFields = [
  "demoKey", "name", "batch", "department", "roll", "academicSession",
  "year", "section", "programType", "program", "subject",
  "registrationNumber", "email", "userId", "isDemo",
];

try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB);
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
  const [legacyRoles, legacyDemoStudents] = await Promise.all([
    db.collection("member_roles").find().toArray(),
    db.collection("demo_students").find().toArray(),
  ]);

  for (const legacy of legacyRoles) {
    const targetCollection = roleCollections[legacy.role];
    if (!targetCollection || !ObjectId.isValid(String(legacy.userId ?? ""))) {
      throw new Error("A member_roles record has an unsupported role or missing userId.");
    }
    const userId = String(legacy.userId);
    const account = await db.collection("user").findOne({ _id: new ObjectId(userId) }, { projection: { email: 1 } });
    if (!account) throw new Error("A member_roles record has no matching account.");
    const profile = legacy.role === "teacher"
      ? await db.collection(targetCollection).findOne({ userId })
      : await db.collection(targetCollection).findOne({ userId });
    if (!profile) throw new Error(`A ${legacy.role} record has no matching profile.`);
    if (legacy.role === "department_head" && profile.department !== (legacy.department ?? "")) {
      throw new Error("A department head profile does not match its legacy department.");
    }
    if (legacy.role === "student" && (profile.department !== (legacy.department ?? "") || profile.batch !== (legacy.batch ?? ""))) {
      throw new Error("A student profile does not match its legacy department or batch.");
    }
    if (legacy.role === "teacher" && String(profile.email ?? "").toLowerCase() !== String(account.email ?? "").toLowerCase()) {
      throw new Error("A teacher profile does not match its account email.");
    }
  }

  const seenDemoKeys = new Set();
  for (const legacy of legacyDemoStudents) {
    if (legacy.isDemo !== true || typeof legacy.demoKey !== "string" || !legacy.demoKey) {
      throw new Error("demo_students contains a non-demo record or a record without demoKey.");
    }
    if (seenDemoKeys.has(legacy.demoKey)) throw new Error("demo_students contains duplicate demoKey values.");
    seenDemoKeys.add(legacy.demoKey);

    const department = legacy.department ?? (String(legacy.batch).includes("ডিগ্রি") ? "ইংরেজি" : "গণিত");
    const honours = String(legacy.batch).includes("অনার্স");
    const program = honours ? "Honours" : "B.A.";
    const expected = {
      ...legacy,
      department,
      email: "",
      userId: null,
      roll: legacy.roll ?? "ডেমো",
      programType: legacy.programType ?? (honours ? "honours" : "degree_pass"),
      program: legacy.program ?? program,
      subject: legacy.subject ?? (honours ? department : program),
      year: legacy.year ?? "১ম বর্ষ",
      academicSession: legacy.academicSession ?? "2022-2023",
      registrationNumber: legacy.registrationNumber ?? `DEMO-${legacy.demoKey}`,
      isDemo: true,
    };
    const migrated = await db.collection("students").findOne({ demoKey: legacy.demoKey });
    if (!migrated) throw new Error("A demo student has no matching students record.");
    for (const field of demoFields) {
      if (!Object.is(migrated[field] ?? null, expected[field] ?? null)) {
        throw new Error(`A migrated demo student has mismatched ${field}.`);
      }
    }
  }

  const hasApply = process.argv.includes("--apply");
  console.log(`Verified ${legacyRoles.length} role records and ${legacyDemoStudents.length} demo student records in ${process.env.MONGODB_DB}.`);
  if (!hasApply) {
    if (["member_roles", "demo_students"].some((name) => existing.has(name))) {
      console.log("No collections were changed. Pass --apply to drop the verified legacy collections.");
    } else {
      console.log("Legacy collections are already absent; no changes were made.");
    }
  } else {
    const dropped = [];
    for (const name of ["member_roles", "demo_students"]) {
      if (existing.has(name)) {
        await db.collection(name).drop();
        dropped.push(name);
      }
    }
    const remaining = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    if (["member_roles", "demo_students"].some((name) => remaining.has(name))) {
      throw new Error("One or more legacy collections still exist after cleanup.");
    }
    console.log(dropped.length
      ? `Dropped ${dropped.join(" and ")}; destination records remain in their separate collections.`
      : "Legacy collections were already absent; no changes were made.");
  }
} finally {
  await client.close();
}
