"use client";

import { Activity, ChevronDown, ClipboardCheck, FileText } from "lucide-react";
import type { OperationsSection } from "./operations";

const modules: { id: OperationsSection; label: string; icon: typeof ClipboardCheck; roles: string[] }[] = [
  { id: "exams", label: "ইনকোর্স পরীক্ষা", icon: FileText, roles: ["admin", "department_head", "teacher", "student"] },
  { id: "assignments", label: "বাড়ির কাজ", icon: FileText, roles: ["admin", "department_head", "teacher", "student"] },
  { id: "monitor", label: "ক্লাস পর্যবেক্ষণ", icon: Activity, roles: ["admin", "department_head"] },
];

export default function LaterModules({ role, onOpen }: { role: string; onOpen: (section: OperationsSection) => void }) {
  const available = modules.filter((item) => item.roles.includes(role));
  if (!available.length) return null;

  return <details className="later-modules">
    <summary>
      <span><strong>অন্যান্য পড়াশোনাসংক্রান্ত কাজ</strong><small>পরীক্ষা, ফলাফল, বাড়ির কাজ ও ক্লাস পর্যবেক্ষণ</small></span>
      <ChevronDown size={18} aria-hidden="true"/>
    </summary>
    <div className="later-module-links">
      {available.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => onOpen(id)}><Icon size={17}/>{label}</button>)}
    </div>
  </details>;
}
