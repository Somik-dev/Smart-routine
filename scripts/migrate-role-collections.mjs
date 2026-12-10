import { MongoClient, ObjectId } from "mongodb";

if (!process.env.MONGODB_URI || !process.env.MONGODB_DB) throw new Error("Set MONGODB_URI and MONGODB_DB");
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });

async function assertUniqueIndexCanBeCreated(database, collectionName, fields) {
  const groupKey = Object.fromEntries(fields.map((field) => [field, `$${field}`]));
  const duplicateGroups = await database.collection(collectionName).aggregate([
    { $group: { _id: groupKey, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 5 },
  ], { allowDiskUse: true }).toArray();
  if (duplicateGroups.length) {
    throw new Error(`Cannot create unique ${collectionName} index (${fields.join(", ")}): duplicate keys exist. Resolve them and rerun; no records were deleted.`);
  }
}

try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB);
  await Promise.all([
    assertUniqueIndexCanBeCreated(db, "attendance", ["classId", "studentId", "date"]),
    assertUniqueIndexCanBeCreated(db, "submissions", ["assignmentId", "studentId"]),
    assertUniqueIndexCanBeCreated(db, "teacher_class_presence", ["classId", "date"]),
    assertUniqueIndexCanBeCreated(db, "exam_results", ["examId", "studentId"]),
  ]);
  const [legacyRoles, demoStudents] = await Promise.all([
    db.collection("member_roles").find().toArray(),
    db.collection("demo_students").find({ isDemo: true }).toArray(),
  ]);
  let movedRoles = 0;
  for (const old of legacyRoles) {
    if (!old.userId || !ObjectId.isValid(old.userId)) continue;
    const account = await db.collection("user").findOne({ _id: new ObjectId(old.userId) }, { projection: { _id: 1, name: 1, email: 1 } });
    if (!account) continue;
    const user = { id: account._id.toString(), email: account.email, name: account.name };
    if (old.role === "admin") {
      await db.collection("admins").updateOne({ userId: user.id }, { $set: { ...user, userId: user.id, createdAt: old.createdAt ?? new Date() } }, { upsert: true });
    } else if (old.role === "department_head") {
      await db.collection("department_heads").updateOne({ userId: user.id }, { $set: { ...user, department: old.department ?? "", createdAt: old.createdAt ?? new Date() } }, { upsert: true });
    } else if (old.role === "teacher") {
      const teacher = await db.collection("teachers").findOne({ email: user.email });
      if (teacher) await db.collection("teachers").updateOne({ _id: teacher._id }, { $set: { userId: user.id, email: user.email } });
      else await db.collection("teachers").insertOne({ userId: user.id, email: user.email, name: user.name, designation: "শিক্ষক", department: old.department ?? "", batch: "", pds: "", phone: "", imageUrl: "" });
    } else continue;
    movedRoles += 1;
  }

  for (const old of demoStudents) {
    const department = old.department ?? (String(old.batch).includes("ডিগ্রি") ? "ইংরেজি" : "গণিত");
    const honours = String(old.batch).includes("অনার্স");
    const program = honours ? "Honours" : "B.A.";
    const row = { ...old, department, email: "", userId: null, roll: old.roll ?? "ডেমো", programType: old.programType ?? (honours ? "honours" : "degree_pass"), program: old.program ?? program, subject: old.subject ?? (honours ? department : program), year: old.year ?? "১ম বর্ষ", academicSession: old.academicSession ?? "2022-2023", registrationNumber: old.registrationNumber ?? `DEMO-${old.demoKey ?? old._id.toString()}`, isDemo: true };
    delete row._id;
    await db.collection("students").updateOne({ demoKey: old.demoKey }, { $set: row, $setOnInsert: { _id: old._id } }, { upsert: true });
  }

  const profiles = ["admins", "department_heads", "teachers", "students"];
  for (const name of profiles) {
    await db.collection(name).createIndex({ userId: 1 }, { unique: true, partialFilterExpression: { userId: { $type: "string" } }, name: "userId_unique" });
    await db.collection(name).createIndex({ email: 1 }, { name: "email_lookup" });
    if (name !== "admins") await db.collection(name).createIndex({ activationCodeHash: 1 }, { unique: true, partialFilterExpression: { activationCodeHash: { $type: "string" } }, name: "activation_code_unique" });
  }
  await db.collection("department_heads").createIndex({ department: 1, name: 1 }, { name: "department_name" });
  await db.collection("teachers").createIndex({ department: 1, name: 1 }, { name: "department_name" });
  await db.collection("students").createIndex({ department: 1, batch: 1, _id: 1 }, { name: "department_batch_page" });
  await db.collection("students").createIndex({ department: 1, _id: -1 }, { name: "department_roster_page" });
  await db.collection("students").createIndex({ department: 1, batch: 1, academicSession: 1, year: 1, section: 1, _id: -1 }, { name: "student_class_roster_page" });
  await db.collection("students").createIndex({ department: 1, academicSession: 1, programType: 1, program: 1, batch: 1, year: 1, section: 1, _id: -1 }, { name: "exam_result_student_roster" });
  await db.collection("students").createIndex({ programType: 1, academicSession: 1, rollSearch: 1, registrationSearch: 1 }, { name: "student_public_lookup" });
  await db.collection("students").updateMany({ nameSearch: { $exists: false }, name: { $type: "string" } }, [{ $set: { nameSearch: { $toLower: "$name" } } }]);
  await db.collection("students").updateMany({ registrationSearch: { $exists: false }, registrationNumber: { $type: "string" } }, [{ $set: { registrationSearch: { $toUpper: "$registrationNumber" } } }]);
  await db.collection("students").updateMany({ rollSearch: { $exists: false }, roll: { $type: "string" } }, [{ $set: { rollSearch: { $toLower: "$roll" } } }]);
  await db.collection("students").createIndex({ department: 1, nameSearch: 1, _id: -1 }, { name: "department_name_search_page" });
  await db.collection("students").createIndex({ department: 1, registrationSearch: 1, _id: -1 }, { name: "department_registration_search_page" });
  await db.collection("students").createIndex({ department: 1, rollSearch: 1, _id: -1 }, { name: "department_roll_search_page" });
  await db.collection("students").createIndex({ department: 1, academicSession: 1, _id: -1 }, { name: "department_session_filter_page" });
  await db.collection("students").createIndex({ department: 1, programType: 1, program: 1, _id: -1 }, { name: "department_program_filter_page" });
  await db.collection("students").createIndex({ department: 1, year: 1, section: 1, _id: -1 }, { name: "department_year_section_filter_page" });
  await db.collection("students").createIndex({ demoKey: 1 }, { unique: true, partialFilterExpression: { demoKey: { $type: "string" } }, name: "demo_key_unique" });
  await db.collection("students").createIndex({ registrationNumber: 1, academicSession: 1 }, { unique: true, partialFilterExpression: { registrationNumber: { $type: "string" }, academicSession: { $type: "string" } }, name: "registration_session_unique" });
  await db.collection("classes").createIndex({ teacherId: 1, batch: 1 }, { name: "teacher_batch" });
  await db.collection("classes").createIndex({ teacherId: 1, batch: 1, academicSession: 1, year: 1, section: 1 }, { name: "teacher_class_scope" });
  await db.collection("classes").createIndex({ teacherId: 1, academicSession: 1, day: 1, start: 1 }, { name: "department_session_timetable" });
  await db.collection("assignments").createIndex({ classId: 1, _id: -1 }, { name: "class_assignment_page" });
  await db.collection("exams").createIndex({ department: 1, batch: 1, date: 1, _id: -1 }, { name: "department_batch_date_page" });
  await db.collection("exams").createIndex({ department: 1, academicSession: 1, programType: 1, batch: 1, year: 1, section: 1, date: 1 }, { name: "department_exam_results" });
  await db.collection("exam_results").createIndex({ examId: 1, studentId: 1 }, { unique: true, name: "exam_student_result_unique" });
  await db.collection("exam_results").createIndex({ studentId: 1, department: 1, academicSession: 1, examId: 1 }, { name: "student_published_exam_results" });
  await db.collection("attendance").createIndex({ classId: 1, date: 1, _id: -1 }, { name: "class_date_attendance_page" });
  await db.collection("attendance").createIndex({ classId: 1, date: 1, studentId: 1 }, { name: "class_date_student_attendance" });
  await db.collection("attendance").createIndex({ classId: 1, studentId: 1, date: 1 }, { unique: true, name: "class_student_date_unique" });
  await db.collection("attendance").createIndex({ studentId: 1, date: 1, _id: -1 }, { name: "student_date_attendance_page" });
  await db.collection("attendance").createIndex({ date: 1, _id: -1 }, { name: "date_attendance_page" });
  await db.collection("submissions").createIndex({ assignmentId: 1, _id: -1 }, { name: "assignment_submission_page" });
  await db.collection("submissions").createIndex({ studentId: 1, assignmentId: 1 }, { name: "student_assignment_submission" });
  await db.collection("submissions").createIndex({ assignmentId: 1, studentId: 1 }, { unique: true, name: "assignment_student_unique" });
  await db.collection("teacher_presence").createIndex({ teacherId: 1, date: 1, _id: -1 }, { name: "teacher_date_presence_page" });
  await db.collection("teacher_presence").createIndex({ teacherId: 1, date: 1 }, { name: "teacher_date_presence" });
  await db.collection("teacher_presence").createIndex({ userId: 1, date: 1, _id: -1 }, { name: "user_date_presence_page" });
  await db.collection("teacher_presence").createIndex({ date: 1, _id: -1 }, { name: "date_teacher_presence_page" });
  await db.collection("teacher_class_presence").createIndex({ classId: 1, date: 1, _id: -1 }, { name: "class_date_presence_page" });
  await db.collection("teacher_class_presence").createIndex({ classId: 1, date: 1 }, { unique: true, name: "class_date_presence_unique" });
  await db.collection("teacher_class_presence").createIndex({ date: 1, _id: -1 }, { name: "date_class_presence_page" });
  console.log(`Role collections ready. Migrated ${movedRoles} role profiles and ${demoStudents.length} legacy demo students. Legacy data was retained.`);
} finally {
  await client.close();
}
