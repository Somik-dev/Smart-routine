import { MongoClient } from "mongodb";

if (!process.env.MONGODB_URI || !process.env.MONGODB_DB) {
  throw new Error("Set MONGODB_URI and MONGODB_DB");
}

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });

try {
  await client.connect();
  const database = client.db(process.env.MONGODB_DB);
  await database.collection("students").createIndex(
    { programType: 1, academicSession: 1, rollSearch: 1, registrationSearch: 1 },
    { name: "student_public_lookup" },
  );
  await database.collection("classes").createIndex(
    { teacherId: 1, academicSession: 1, day: 1, start: 1 },
    { name: "department_session_timetable" },
  );
  await database.collection("students").createIndex(
    { department: 1, academicSession: 1, programType: 1, program: 1, batch: 1, year: 1, section: 1, _id: -1 },
    { name: "exam_result_student_roster" },
  );
  await database.collection("exams").createIndex(
    { department: 1, academicSession: 1, programType: 1, batch: 1, year: 1, section: 1, date: 1 },
    { name: "department_exam_results" },
  );
  await database.collection("exam_results").createIndex(
    { examId: 1, studentId: 1 },
    { unique: true, name: "exam_student_result_unique" },
  );
  await database.collection("exam_results").createIndex(
    { studentId: 1, department: 1, academicSession: 1, examId: 1 },
    { name: "student_published_exam_results" },
  );
  console.log("Student lookup, exam results, and department timetable indexes are ready.");
} finally {
  await client.close();
}
