import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { currentRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { writeAdminAudit } from "@/lib/admin-audit";
import { validAdminEditPin } from "@/lib/admin-pin";

const collections: Record<string, string> = {
  teacher: "teachers",
  class: "classes",
  announcement: "announcements",
  admin: "admins",
  exam: "exams",
  assignment: "assignments",
  academic_topic: "academic_progress",
};

function validPin(request: NextRequest) {
  return validAdminEditPin(request.headers.get("x-edit-pin"));
}

export async function GET(request: NextRequest) {
  const { role } = await currentRole();
  if (role !== "admin" || !validPin(request)) return NextResponse.json({ error: "Admin অনুমতি ও PIN প্রয়োজন" }, { status: 403 });
  const rows = await db.collection("admin_audit_logs").find({}, { projection: { before: 0, after: 0 } }).sort({ createdAt: -1 }).limit(100).toArray();
  return NextResponse.json(rows.map((row) => ({ id: row._id.toString(), action: row.action, entity: row.entity, entityId: row.entityId, summary: row.summary, undoable: !!row.undoable, undoneAt: row.undoneAt ?? null, createdAt: row.createdAt })), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const { role, user } = await currentRole();
  if (Boolean(role === "admin")) return NextResponse.json({ error: "Admin শুধু audit তথ্য পর্যবেক্ষণ করতে পারবেন" }, { status: 403 });
  if (role !== "admin" || !user || !validPin(request)) return NextResponse.json({ error: "Admin অনুমতি ও PIN প্রয়োজন" }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const id = typeof body.id === "string" ? body.id : "";
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Audit record পাওয়া যায়নি" }, { status: 400 });
  const audit = await db.collection("admin_audit_logs").findOne({ _id: new ObjectId(id) });
  if (!audit || !audit.undoable || audit.undoneAt || !collections[audit.entity]) return NextResponse.json({ error: "এই কাজটি আর ফিরিয়ে নেওয়া যাবে না" }, { status: 409 });

  const collection = db.collection(collections[audit.entity]);
  const entityId = String(audit.entityId ?? "");
  if (!ObjectId.isValid(entityId)) return NextResponse.json({ error: "Record ID সঠিক নয়" }, { status: 400 });
  const entityObjectId = new ObjectId(entityId);
  const before = audit.before as Record<string, unknown> | undefined;
  const after = audit.after as Record<string, unknown> | undefined;
  const snapshotFilter = (snapshot: Record<string, unknown> | undefined) => {
    if (!snapshot) return null;
    const expectedFields = Object.fromEntries(Object.entries(snapshot).filter(([key, value]) => key !== "_id" && value !== undefined));
    const expectedFieldCount = Object.keys(expectedFields).length + 1;
    return {
      _id: entityObjectId,
      ...expectedFields,
      $expr: { $eq: [{ $size: { $objectToArray: "$$ROOT" } }, expectedFieldCount] },
    };
  };
  if (audit.action === "create") {
    const filter = snapshotFilter(after);
    if (!filter) return NextResponse.json({ error: "এই record-এর আগের অবস্থার snapshot নেই; নিরাপদে Undo করা যাবে না" }, { status: 409 });
    if (audit.entity === "exam" && await db.collection("exam_results").countDocuments({ examId: entityId })) return NextResponse.json({ error: "এই পরীক্ষায় ফল যোগ হয়েছে; আগে ফল মুছে নিন" }, { status: 409 });
    const result = await collection.deleteOne(filter);
    if (!result.deletedCount) return NextResponse.json({ error: "এই record তৈরির পর বদলেছে বা মুছে গেছে। বর্তমান তথ্য নিরাপদ রাখতে Undo করা হয়নি।" }, { status: 409 });
  } else if (audit.action === "delete") {
    if (!before) return NextResponse.json({ error: "আগের তথ্য সংরক্ষিত নেই" }, { status: 409 });
    if (await collection.findOne({ _id: entityObjectId })) return NextResponse.json({ error: "এই ID-তে নতুন record আছে; ফিরিয়ে নেওয়া যাচ্ছে না" }, { status: 409 });
    const restored = { ...before };
    const relatedResults = Array.isArray(restored.__relatedResults) ? restored.__relatedResults : [];
    delete restored.__relatedResults;
    await collection.insertOne(restored as never);
    if (audit.entity === "exam" && relatedResults.length) await db.collection("exam_results").insertMany(relatedResults as never[]);
  } else if (audit.action === "update") {
    const filter = snapshotFilter(after);
    if (!before || !filter) return NextResponse.json({ error: "এই edit-এর আগের অবস্থার snapshot নেই; নিরাপদে Undo করা যাবে না" }, { status: 409 });
    const result = await collection.replaceOne(filter, before as never);
    if (!result.matchedCount) return NextResponse.json({ error: "এই edit-এর পর record বদলেছে বা মুছে গেছে। বর্তমান তথ্য নিরাপদ রাখতে Undo করা হয়নি।" }, { status: 409 });
  } else {
    return NextResponse.json({ error: "এই ধরনের কাজ ফিরিয়ে নেওয়া যাবে না" }, { status: 409 });
  }

  const now = new Date();
  await db.collection("admin_audit_logs").updateOne({ _id: audit._id, undoneAt: { $exists: false } }, { $set: { undoneAt: now, undoneBy: user.id } });
  await writeAdminAudit({ actorId: user.id, action: "undo", entity: audit.entity, entityId, summary: `আগের কাজ ফিরিয়ে নেওয়া হয়েছে: ${String(audit.summary ?? "")}`, undoable: false });
  return NextResponse.json({ ok: true });
}
