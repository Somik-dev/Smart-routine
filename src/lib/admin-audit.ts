import { db } from "@/lib/db";

export type AdminAuditEntity = "teacher" | "class" | "department" | "announcement" | "admin" | "exam" | "assignment" | "academic_topic" | "bulk_import" | "system";
export type AdminAuditAction = "create" | "update" | "delete" | "disable" | "enable" | "undo";

export async function writeAdminAudit(input: {
  actorId: string;
  action: AdminAuditAction;
  entity: AdminAuditEntity;
  entityId: string;
  summary: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  undoable?: boolean;
}) {
  await db.collection("admin_audit_logs").insertOne({
    ...input,
    undoable: input.undoable ?? ["create", "update", "delete"].includes(input.action),
    createdAt: new Date(),
  });
}
