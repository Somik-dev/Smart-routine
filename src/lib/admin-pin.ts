import { timingSafeEqual } from "node:crypto";

export function validAdminEditPin(provided: string | null | undefined) {
  const expected = process.env.ADMIN_EDIT_PIN ?? "";
  if (expected.length < 12) return false;
  const supplied = Buffer.from(provided ?? "");
  const configured = Buffer.from(expected);
  return supplied.length === configured.length && timingSafeEqual(supplied, configured);
}
