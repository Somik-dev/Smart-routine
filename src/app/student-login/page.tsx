import StudentLogin from "../student-login";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Staff login", robots: { index: false, follow: false } };

export default function Page() {
  return <StudentLogin />;
}
