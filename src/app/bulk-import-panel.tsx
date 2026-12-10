"use client";

import SearchableSelect from "./searchable-select";

import { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import * as XLSX from "xlsx";
import { apiErrorMessage, useImportRecordsMutation } from "@/lib/store/api";

type ImportKind = "teachers" | "classes" | "students";
type Row = { rowNumber: number; data: Record<string, unknown> };
type RowError = { rowNumber: number; message: string };
type SetupCode = { name: string; code: string; registrationNumber?: string; academicSession?: string };

const teacherColumns = ["name", "designation", "department", "code", "batch", "pds", "phone", "district", "joiningDate", "postingInfo", "employmentStatus", "imageUrl", "birthDate", "prlDate"];
const classColumns = ["day", "start", "end", "title", "level", "batch", "academicSession", "year", "section", "room", "teacherName", "department", "type"];
const studentColumns = ["name", "programType", "program", "subject", "academicSession", "registrationNumber", "year", "section", "roll"];
const requiredColumns: Record<ImportKind, string[]> = {
  teachers: ["name", "designation", "department"],
  classes: ["day", "start", "end", "title", "level", "batch", "academicSession", "year", "section", "room", "teacherName", "type"],
  students: studentColumns,
};
const weekdays = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
const englishWeekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function normalizeCell(value: unknown, field: string) {
  if (value instanceof Date) {
    if (field === "start" || field === "end") return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "number") {
    if (["registrationNumber", "roll", "academicSession"].includes(field)) return String(value);
    if ((field === "start" || field === "end") && value >= 0 && value < 1) {
      const totalMinutes = Math.round(value * 1440) % 1440;
      return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
    }
    if (field === "birthDate" || field === "prlDate" || field === "joiningDate") {
      const parts = XLSX.SSF.parse_date_code(value);
      if (parts) return `${String(parts.y).padStart(4, "0")}-${String(parts.m).padStart(2, "0")}-${String(parts.d).padStart(2, "0")}`;
    }
  }
  return String(value ?? "").replace(/^\uFEFF/, "").trim();
}

function normalizeDay(value: unknown) {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  const text = String(value ?? "").trim().toLocaleLowerCase();
  const bangla = weekdays.indexOf(text);
  if (bangla >= 0) return bangla;
  const english = englishWeekdays.indexOf(text);
  if (english >= 0) return english;
  const numeric = Number(text);
  return Number.isInteger(numeric) ? numeric : text;
}

function normalizeClassType(value: unknown) {
  const text = String(value ?? "").trim().toLocaleLowerCase();
  if (text === "lab" || text.includes("ল্যাব")) return "lab";
  if (text === "practical" || text.includes("প্র্যাকটিক্যাল")) return "practical";
  if (text === "theory" || text === "class" || text.includes("ক্লাস")) return "theory";
  return text;
}

function normalizeStudentProgramType(value: unknown) {
  const text = String(value ?? "").trim().toLocaleLowerCase();
  if (text === "honours" || text.includes("অনার্স")) return "honours";
  if (text === "degree_pass" || text.includes("degree") || text.includes("ডিগ্রি")) return "degree_pass";
  if (text === "masters" || text.includes("মাস্টার্স")) return "masters";
  return text;
}

export default function BulkImportPanel({ role, pin = "", department = "", onImported, onlyKind }: { role: "admin" | "department_head"; pin?: string; department?: string; onImported: () => void | Promise<void>; onlyKind?: ImportKind }) {
  const [kind, setKind] = useState<ImportKind>(onlyKind ?? (role === "department_head" ? "students" : "classes"));
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [errors, setErrors] = useState<RowError[]>([]);
  const [setupCodes, setSetupCodes] = useState<SetupCode[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ complete: number; total: number; imported: number } | null>(null);
  const [importRecords] = useImportRecordsMutation();

  async function readFile(file?: File) {
    setRows([]); setErrors([]); setSetupCodes([]); setMessage("");
    if (!file) { setFileName(""); return; }
    setFileName(file.name);
    if (file.size > 10 * 1024 * 1024) { setMessage("ফাইল ১০ MB-এর মধ্যে দিন"); return; }
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: false });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) { setMessage("ফাইলে কোনো worksheet পাওয়া যায়নি"); return; }
      const sheetRows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { header: 1, raw: true, defval: "", blankrows: true }) as unknown[][];
      if (!sheetRows.length) { setMessage("ফাইলটি খালি"); return; }
      const headers = sheetRows[0].map((value) => String(value ?? "").replace(/^\uFEFF/, "").trim());
      const missing = requiredColumns[kind].filter((column) => !headers.includes(column));
      if (missing.length) { setMessage(`Template-এর এই column নেই: ${missing.join(", ")}`); return; }
      const parsed: Row[] = [];
      for (let index = 1; index < sheetRows.length; index++) {
        const source = sheetRows[index];
        if (!source.some((value) => String(value ?? "").trim())) continue;
        const data: Record<string, unknown> = {};
        headers.forEach((header, columnIndex) => {
          if (header) {
            const value = normalizeCell(source[columnIndex], header);
            if (value !== "") data[header] = value;
          }
        });
      if (kind === "classes") {
          data.day = normalizeDay(data.day);
          data.type = normalizeClassType(data.type);
          if (role === "department_head" && !String(data.department ?? "").trim()) data.department = department;
        }
      if (kind === "students") data.programType = normalizeStudentProgramType(data.programType);
        parsed.push({ rowNumber: index + 1, data });
      }
      if (!parsed.length) { setMessage("Header-এর পরে কোনো তথ্য নেই"); return; }
      const rowLimit = kind === "students" ? 20000 : 500;
      if (parsed.length > rowLimit) { setMessage(`একটি ফাইলে সর্বোচ্চ ${new Intl.NumberFormat("bn-BD").format(rowLimit)}টি row দিন`); return; }
      setRows(parsed);
      setMessage(`${parsed.length}টি row preview করা হয়েছে। Import-এর আগে তথ্য মিলিয়ে নিন।`);
    } catch {
      setMessage("ফাইল পড়া যায়নি। CSV, XLS বা XLSX file দিন।");
    }
  }

  function downloadTemplate() {
    const columns = kind === "teachers" ? teacherColumns : kind === "students" ? studentColumns : classColumns;
    const worksheet = XLSX.utils.aoa_to_sheet([columns]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, kind === "teachers" ? "Teachers" : kind === "students" ? "Students" : "Classes");
    XLSX.writeFile(workbook, kind === "teachers" ? "teacher-template.xlsx" : kind === "students" ? "student-template.xlsx" : "class-routine-template.xlsx");
  }

  function downloadSetupCodes() {
    const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const csv = ["name,setupCode", ...setupCodes.map((item) => `${escape(item.name)},${escape(item.code)}`)].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "teacher-setup-codes.csv"; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadErrors() {
    const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const csv = ["rowNumber,error", ...errors.map((item) => `${item.rowNumber},${escape(item.message)}`)].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "student-import-errors.csv"; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function submit() {
    setBusy(true); setErrors([]); setSetupCodes([]); setMessage(""); setProgress(null);
    try {
      if (kind === "students") {
        const chunkSize = 200;
        const combinedErrors: RowError[] = [];
        let imported = 0;
        setProgress({ complete: 0, total: rows.length, imported });
        for (let offset = 0; offset < rows.length; offset += chunkSize) {
          const chunk = rows.slice(offset, offset + chunkSize);
          try {
            const result = await importRecords({ kind, rows: chunk, pin: undefined }).unwrap();
            imported += result.imported ?? 0;
            combinedErrors.push(...(result.errors ?? []));
          } catch (error) {
            const response = error as { data?: { errors?: RowError[]; error?: string } };
            if (Array.isArray(response.data?.errors) && response.data.errors.length) combinedErrors.push(...response.data.errors);
            else combinedErrors.push(...chunk.map((row) => ({ rowNumber: row.rowNumber, message: `এই অংশ import হয়নি: ${response.data?.error ?? apiErrorMessage(error, "server error")}` })));
            const completed = offset + chunk.length;
            for (const pending of rows.slice(completed)) combinedErrors.push({ rowNumber: pending.rowNumber, message: "আগের অংশে server সমস্যা হওয়ায় এই row import করা হয়নি" });
            setProgress({ complete: offset + chunk.length, total: rows.length, imported });
            break;
          }
          setProgress({ complete: Math.min(offset + chunk.length, rows.length), total: rows.length, imported });
        }
        setSetupCodes([]);
        setErrors(combinedErrors);
        const failedRows = new Set(combinedErrors.map((item) => item.rowNumber));
        setRows(rows.filter((row) => failedRows.has(row.rowNumber)));
        if (!failedRows.size) setFileName("");
        setMessage(`${new Intl.NumberFormat("bn-BD").format(imported)}টি শিক্ষার্থী profile যোগ হয়েছে${failedRows.size ? `; ${new Intl.NumberFormat("bn-BD").format(failedRows.size)}টি row ঠিক করতে হবে` : "।"}`);
      } else {
        const result = await importRecords({ kind, rows, pin: role === "admin" ? pin : undefined }).unwrap();
        setSetupCodes(Array.isArray(result.setupCodes) ? result.setupCodes : []);
        setMessage(`${result.imported}টি ${kind === "teachers" ? "শিক্ষক profile" : "ক্লাস"} সফলভাবে import হয়েছে।`);
        setRows([]); setFileName("");
      }
      await onImported();
    } catch (error) {
      const response = error as { data?: { errors?: unknown } };
      const rowErrors = response.data?.errors;
      setErrors(Array.isArray(rowErrors) ? rowErrors as RowError[] : []);
      setMessage(apiErrorMessage(error, "Server-এর সঙ্গে যোগাযোগ করা যায়নি"));
    } finally { setBusy(false); }
  }

  const columns = rows[0] ? Object.keys(rows[0].data).slice(0, 7) : [];
  const recordName = kind === "teachers" ? "শিক্ষক profile" : kind === "students" ? "শিক্ষার্থী profile" : "ক্লাস";
  const rowLimit = kind === "students" ? "২০,০০০ row (প্রতি request-এ ২০০টি)" : "৫০০ row";
  return <section className="card bulk-import-panel">
    <div className="card-head"><div><small>একসঙ্গে তথ্য যোগ</small><h2>CSV / Excel Import</h2></div><FileSpreadsheet size={20}/></div>
    <p className="muted-text">প্রথম worksheet-এর তথ্য নেওয়া হবে। Template-এর column heading একই রাখুন। {kind === "students" ? "programType: honours / degree_pass / masters; session যেমন 2024-25; Honours/Masters-এ subject নিজের বিভাগ হতে হবে। Registration ও roll column Excel-এ Text format রাখুন, যাতে শুরুর zero না হারায়।" : kind === "teachers" ? "name, designation ও department আবশ্যক। Department আগে Admin-এর বিভাগ পাতায় তৈরি থাকতে হবে। একই নাম ও বিভাগের duplicate profile import হবে না।" : "ক্লাসের সময় HH:MM, সেশন 2024-25। HSC হলে level=একাদশ বা দ্বাদশ দিন এবং year-এ একই মান দিন। একই সময়ে শিক্ষক বা কক্ষের সংঘর্ষ সব programme-এ যাচাই হয়; শিক্ষক ও বিভাগের নাম profile-এর সঙ্গে মিলতে হবে।"}</p>
    <div className="form-row" style={onlyKind ? { gridTemplateColumns: "1fr" } : undefined}>{!onlyKind && <label>তথ্যের ধরন<SearchableSelect value={kind} onChange={(event) => { setKind(event.target.value as ImportKind); setRows([]); setErrors([]); setSetupCodes([]); setMessage(""); setFileName(""); setProgress(null); }}><option value="classes">ক্লাস রুটিন</option>{role === "admin" && <option value="teachers">শিক্ষক profile</option>}{role === "department_head" && <option value="students">শিক্ষার্থী profile</option>}</SearchableSelect></label>}<label>{kind === "teachers" ? "শিক্ষক CSV / Excel ফাইল" : "CSV / Excel ফাইল"}<input type="file" accept=".csv,.xlsx,.xls" onChange={(event) => void readFile(event.target.files?.[0])}/></label></div>
    <div className="bulk-import-actions"><button type="button" className="outline-button" onClick={downloadTemplate}><Download size={16}/> {kind === "teachers" ? "শিক্ষক template" : kind === "students" ? "শিক্ষার্থী template" : "ক্লাস template"} নামান</button><span>সর্বোচ্চ {rowLimit} · ১০ MB</span></div>
    {fileName && <p className="muted-text">ফাইল: {fileName}</p>}
    {rows.length > 0 && <div className="bulk-preview"><strong>{rows.length}টি row · Preview</strong><div className="bulk-table-wrap"><table><thead><tr><th>Row</th>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{rows.slice(0, 6).map((row) => <tr key={row.rowNumber}><td>{row.rowNumber}</td>{columns.map((column) => <td key={column}>{String(row.data[column] ?? "")}</td>)}</tr>)}</tbody></table></div>{rows.length > 6 && <small>প্রথম ৬টি row দেখানো হচ্ছে।</small>}</div>}
    {message && <p className="notice" role="status">{message}</p>}
    {progress && kind === "students" && <div className="import-progress" role="status" aria-live="polite"><div><strong>শিক্ষার্থী import হচ্ছে</strong><span>{new Intl.NumberFormat("bn-BD").format(progress.complete)} / {new Intl.NumberFormat("bn-BD").format(progress.total)} row · {new Intl.NumberFormat("bn-BD").format(progress.imported)} যোগ হয়েছে</span></div><progress max={progress.total} value={progress.complete}/></div>}
    {errors.length > 0 && <div className="bulk-errors"><div className="bulk-errors-head"><strong>যে row-গুলো ঠিক করতে হবে ({new Intl.NumberFormat("bn-BD").format(errors.length)})</strong><button type="button" className="outline-button" onClick={downloadErrors}><Download size={15}/> ভুলের CSV নামান</button></div>{errors.slice(0, 20).map((error, index) => <p key={`${error.rowNumber}-${index}`}>Row {error.rowNumber}: {error.message}</p>)}{errors.length > 20 && <small>আরও {errors.length - 20}টি row-র ভুল CSV-তে আছে।</small>}</div>}
    {setupCodes.length > 0 && <div className="bulk-setup-codes"><p>শিক্ষকরা profile যুক্ত করতে একবারের setup code ব্যবহার করবেন। কোডগুলো এখনই সংরক্ষণ করুন।</p><button type="button" className="outline-button" onClick={downloadSetupCodes}><Download size={16}/> শিক্ষক setup code CSV নামান</button></div>}
    <button type="button" className="primary" disabled={!rows.length || busy || (role === "admin" && !pin)} onClick={() => void submit()}><Upload size={16}/>{busy ? "Import হচ্ছে…" : `${rows.length && errors.length ? "ভুল row আবার import করুন" : "Preview করা তথ্য"} ${recordName} Import করুন`}</button>
  </section>;
}
