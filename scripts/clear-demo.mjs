import { MongoClient } from "mongodb";
if (!process.env.MONGODB_URI || !process.env.MONGODB_DB) throw new Error("Set MONGODB_URI and MONGODB_DB");
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB);
  for (const name of ["attendance", "submissions", "teacher_presence", "teacher_class_presence", "assignments", "exams", "announcements", "classes", "students", "demo_students", "teachers"]) {
    const result = await db.collection(name).deleteMany({ isDemo: true });
    console.log(`${name}: ${result.deletedCount} demo records removed`);
  }
} finally { await client.close(); }
