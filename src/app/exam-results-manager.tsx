"use client";

import SearchableSelect from "./searchable-select";
import { confirmWithToast } from "@/lib/toast-notifications";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, RefreshCw, Search, Upload, X } from "lucide-react";
import * as XLSX from "xlsx";
import { apiErrorMessage, useGetExamResultsQuery, useSaveExamResultsMutation, useSetExamResultsPublicationMutation, type ImportRowError } from "@/lib/store/api";

type ResultRow = { rowNumber: number; roll: string; registrationNumber: string; marksObtained: string | number; status: "present" | "absent" };

function canonicalHeader(value: unknown) {
  const key = String(value ?? "").trim().toLocaleLowerCase().replace(/[\s_.\-:/()]+/g, "");
  if (["roll", "classroll", "rollno", "rollnumber", "examroll", "রোল", "ক্লাসরোল", "রোলনং"].includes(key)) return "roll";
  if (["registrationnumber", "registrationno", "registration", "regno", "regnumber", "রেজিস্ট্রেশন", "রেজিস্ট্রেশননম্বর", "রেজিনং"].includes(key)) return "registrationNumber";
  if (["marks", "marksobtained", "score", "obtainedmarks", "প্রাপ্তনম্বর", "নম্বর", "প্রাপ্তনম্বর"].includes(key)) return "marksObtained";
  if (["status", "attendance", "উপস্থিতি", "অবস্থা"].includes(key)) return "status";
  return key;
}

function absentValue(value: unknown) {
  const status = String(value ?? "").trim().toLocaleLowerCase();
  return ["absent", "a", "অনুপস্থিত"].includes(status);
}

export default function ExamResultsManager({ examId, pin, onClose }: { examId: string; pin: string; onClose: () => void }) {
  const [cursor, setCursor] = useState<string | undefined>();
  const [history, setHistory] = useState<(string | undefined)[]>([]);
  const [pageNumber, setPageNumber] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [scores, setScores] = useState<Record<string, string>>({});
  const [statuses, setStatuses] = useState<Record<string, "present" | "absent">>({});
  const [dirty, setDirty] = useState<Set<string>>(() => new Set());
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<ImportRowError[]>([]);
  const [importRows, setImportRows] = useState<ResultRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ complete: number; total: number; saved: number } | null>(null);
  const [setExamResultsPublication] = useSetExamResultsPublicationMutation();
  const [saveExamResults] = useSaveExamResultsMutation();
  const { currentData: page, isFetching, isError, error, refetch } = useGetExamResultsQuery({ examId, cursor, q: search || undefined });

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const next = searchInput.trim();
      if (next !== search) {
        setSearch(next);
        setCursor(undefined);
        setHistory([]);
        setPageNumber(1);
      }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput, search]);

  useEffect(() => {
    if (!page) return;
    const nextScores: Record<string, string> = {};
    const nextStatuses: Record<string, "present" | "absent"> = {};
    for (const student of page.students) {
      nextScores[student.id] = student.marksObtained === null ? "" : String(student.marksObtained);
      nextStatuses[student.id] = student.status ?? "present";
    }
    setScores(nextScores);
    setStatuses(nextStatuses);
    setDirty(new Set());
  }, [page?.students]);

  const studentLabel = useMemo(() => page ? `մোট ${new Intl.NumberFormat("bn-BD").format(page.totalCount)} জন` : "শিক্ষার্থী তালিকা লোড হচ্ছে…", [page]);

  async function saveRows(rows: ResultRow[], refresh = true) {
    const response = await saveExamResults({
      examId,
      pin: pin || undefined,
      refresh,
      rows: rows.map((row) => ({ ...row, marksObtained: row.status === "absent" ? 0 : row.marksObtained })),
    }).unwrap();
    if (refresh) await refetch();
    return response;
  }

  async function saveCurrentPage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!page || !dirty.size) { setMessage("সংরক্ষণ করার মতো কোনো পরিবর্তন নেই।"); return; }
    const rows = page.students.filter((student) => dirty.has(student.id)).map((student, index) => ({
      rowNumber: index + 2,
      roll: student.roll,
      registrationNumber: student.registrationNumber,
      marksObtained: scores[student.id] ?? "",
      status: statuses[student.id] ?? "present",
    }));
    const empty = rows.find((row) => row.status === "present" && String(row.marksObtained).trim() === "");
    if (empty) { setMessage(`Roll ${empty.roll}-এর নম্বর দিন, অথবা অনুপস্থিত নির্বাচন করুন।`); return; }
    setBusy(true); setErrors([]); setMessage("");
    try {
      const result = await saveRows(rows);
      setErrors(result.errors ?? []);
      setMessage(`${new Intl.NumberFormat("bn-BD").format(result.imported ?? 0)}টি নম্বর সংরক্ষিত হয়েছে${result.errors?.length ? `; ${result.errors.length}টি row যাচাই করুন।` : "।"}`);
    } catch (saveError) { setMessage(apiErrorMessage(saveError, "নম্বর সংরক্ষণ করা যায়নি")); }
    finally { setBusy(false); }
  }

  async function readFile(file?: File) {
    setImportRows([]); setErrors([]); setMessage(""); setFileName(file?.name ?? "");
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setMessage("ফাইল ১০ MB-এর মধ্যে দিন।"); return; }
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { cellDates: false });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) { setMessage("ফাইলে কোনো worksheet নেই।"); return; }
      const values = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, raw: true, defval: "", blankrows: true }) as unknown[][];
      if (!values.length) { setMessage("ফাইলটি খালি।"); return; }
      const headers = values[0].map(canonicalHeader);
      const missing = ["roll", "registrationNumber", "marksObtained"].filter((column) => !headers.includes(column));
      if (missing.length) { setMessage(`এই column দরকার: ${missing.join(", ")}`); return; }
      const parsed: ResultRow[] = [];
      for (let index = 1; index < values.length; index++) {
        const source = values[index];
        if (!source.some((cell) => String(cell ?? "").trim())) continue;
        const row: Record<string, unknown> = {};
        headers.forEach((header, column) => { if (header) row[header] = source[column]; });
        const status = absentValue(row.status) || absentValue(row.marksObtained) ? "absent" : "present";
        const rawMarks = status === "absent" ? 0 : row.marksObtained;
        parsed.push({
          rowNumber: index + 1,
          roll: String(row.roll ?? "").trim(),
          registrationNumber: String(row.registrationNumber ?? "").trim(),
          marksObtained: rawMarks as string | number,
          status,
        });
      }
      if (!parsed.length) { setMessage("Header-এর পরে কোনো নম্বর পাওয়া যায়নি।"); return; }
      if (parsed.length > 20000) { setMessage("একটি ফাইলে সর্বোচ্চ ২০,০০০ row দিন।"); return; }
      setImportRows(parsed);
      setMessage(`${new Intl.NumberFormat("bn-BD").format(parsed.length)}টি row preview হয়েছে। Roll ও registration মিলিয়ে নিন।`);
    } catch { setMessage("ফাইল পড়া যায়নি। CSV, XLS বা XLSX দিন।"); }
  }

  async function importFile() {
    if (!importRows.length) return;
    setBusy(true); setErrors([]); setMessage(""); setProgress({ complete: 0, total: importRows.length, saved: 0 });
    const allErrors: ImportRowError[] = [];
    let saved = 0;
    const chunkSize = 200;
    try {
      for (let offset = 0; offset < importRows.length; offset += chunkSize) {
        const chunk = importRows.slice(offset, offset + chunkSize);
        try {
          const response = await saveRows(chunk, false);
          saved += response.imported ?? 0;
          allErrors.push(...(response.errors ?? []));
        } catch (importError) {
          const response = importError as { data?: { error?: string; errors?: ImportRowError[] } };
          if (response.data?.errors?.length) allErrors.push(...response.data.errors);
          else allErrors.push(...chunk.map((row) => ({ rowNumber: row.rowNumber, message: response.data?.error ?? apiErrorMessage(importError, "server error") })));
          for (const pending of importRows.slice(offset + chunk.length)) allErrors.push({ rowNumber: pending.rowNumber, message: "আগের অংশে server সমস্যা হওয়ায় row import হয়নি" });
          setProgress({ complete: offset + chunk.length, total: importRows.length, saved });
          break;
        }
        setProgress({ complete: Math.min(offset + chunk.length, importRows.length), total: importRows.length, saved });
      }
      setErrors(allErrors);
      await refetch();
      setImportRows(importRows.filter((row) => allErrors.some((errorItem) => errorItem.rowNumber === row.rowNumber)));
      if (!allErrors.length) { setFileName(""); setImportRows([]); }
      setMessage(`${new Intl.NumberFormat("bn-BD").format(saved)}টি নম্বর সংরক্ষিত হয়েছে${allErrors.length ? `; ${new Intl.NumberFormat("bn-BD").format(allErrors.length)}টি row ঠিক করুন।` : "।"}`);
    } finally { setBusy(false); }
  }

  function downloadTemplate() {
    const sheet = XLSX.utils.aoa_to_sheet([["roll", "registrationNumber", "marksObtained", "status"]]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Incourse Results");
    XLSX.writeFile(workbook, "incourse-result-template.xlsx");
  }

  function downloadErrors() {
    const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const csv = ["rowNumber,error", ...errors.map((item) => `${item.rowNumber},${escape(item.message)}`)].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "incourse-result-errors.csv"; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function publish(action: "publish" | "unpublish") {
    const prompt = action === "publish" ? "সব শিক্ষার্থীর নম্বর ঠিক আছে? প্রকাশের পর student lookup-এ দেখা যাবে।" : "ফলাফল সাময়িকভাবে আড়াল করে নম্বর সম্পাদনা করবেন?";
    if (!await confirmWithToast(prompt)) return;
    setBusy(true); setMessage("");
    try {
      await setExamResultsPublication({ examId, action, pin: pin || undefined }).unwrap();
      await refetch();
      setMessage(action === "publish" ? "ফলাফল প্রকাশিত হয়েছে।" : "ফলাফল প্রকাশ বাতিল হয়েছে; এখন নম্বর সম্পাদনা করা যাবে।");
    } catch (publishError) { setMessage(apiErrorMessage(publishError, "ফলাফল প্রকাশের কাজটি সম্পন্ন হয়নি")); }
    finally { setBusy(false); }
  }

  const nextCursor = page?.nextCursor ?? null;
  const isPublished = !!page?.publishedAt;

  return <section className="card exam-results-manager">
    <div className="card-head"><div><small>নম্বর, যাচাই ও প্রকাশ</small><h2>ইনকোর্স ফলাফল</h2></div><button className="outline-button" type="button" onClick={onClose} aria-label="ফলাফল panel বন্ধ"><X size={18}/></button></div>
    {page && <>
      <div className="exam-result-summary"><div><strong>{page.exam.title}</strong><span>{page.exam.department} · {page.exam.program} · {page.exam.academicSession} · {page.exam.year} · Section {page.exam.section}</span></div><div className={isPublished ? "published" : "draft"}>{isPublished ? "প্রকাশিত" : "Draft"}<small>{new Intl.NumberFormat("bn-BD").format(page.entryCount)} / {new Intl.NumberFormat("bn-BD").format(page.totalCount)} জনের নম্বর</small></div></div>
      {isPublished && <p className="exam-result-published"><CheckCircle2 size={17}/> প্রকাশিত ফল এখন শিক্ষার্থীর roll ও registration lookup-এ দেখা যাচ্ছে।</p>}

      {!isPublished && <section className="exam-result-import">
        <div><strong><FileSpreadsheet size={18}/> CSV / Excel থেকে নম্বর দিন</strong><small>Column: roll, registrationNumber, marksObtained, status (present / absent)। Excel-এ roll ও registration Text format রাখুন।</small></div>
        <div className="exam-result-import-actions"><button type="button" className="outline-button" onClick={downloadTemplate}><Download size={16}/> Template</button><label className="outline-button exam-result-file"><Upload size={16}/> ফাইল বাছুন<input type="file" accept=".csv,.xlsx,.xls" onChange={(event) => void readFile(event.target.files?.[0])}/></label></div>
        {fileName && <small className="exam-result-file-name">{fileName}</small>}
        {importRows.length > 0 && <><p className="exam-result-preview-label">Preview: {new Intl.NumberFormat("bn-BD").format(importRows.length)} row · প্রথম ৫টি দেখানো হচ্ছে</p><div className="exam-result-table-wrap"><table className="exam-result-table"><thead><tr><th>Row</th><th>Roll</th><th>Registration</th><th>নম্বর</th><th>অবস্থা</th></tr></thead><tbody>{importRows.slice(0, 5).map((row) => <tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.roll}</td><td>{row.registrationNumber}</td><td>{row.marksObtained}</td><td>{row.status === "absent" ? "অনুপস্থিত" : "উপস্থিত"}</td></tr>)}</tbody></table></div><button className="primary" type="button" disabled={busy} onClick={() => void importFile()}><Upload size={16}/>{busy ? "Import হচ্ছে…" : "নম্বর Import করুন"}</button></>}
      </section>}

      <div className="exam-results-toolbar"><label><span>শিক্ষার্থী খুঁজুন</span><div><Search size={16}/><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="নাম / roll / registration"/></div></label><span>{studentLabel}</span></div>
      {isError && <div className="student-roster-error" role="alert"><AlertCircle size={18}/><span>{apiErrorMessage(error, "রেজাল্ট roster আনা যায়নি")}</span><button className="outline-button" onClick={() => void refetch()}><RefreshCw size={15}/> আবার চেষ্টা</button></div>}
      {!isError && <form onSubmit={saveCurrentPage}>
        <div className="exam-result-table-wrap" aria-busy={isFetching}>
          <table className="exam-result-table"><thead><tr><th>শিক্ষার্থী</th><th>Roll</th><th>Registration</th><th>অবস্থা</th><th>প্রাপ্ত নম্বর / {new Intl.NumberFormat("bn-BD").format(page.exam.totalMarks)}</th></tr></thead><tbody>
            {page.students.map((student) => <tr key={student.id}>
              <td>{student.name}</td><td>{student.roll}</td><td>{student.registrationNumber}</td>
              <td><SearchableSelect aria-label={`${student.name}-এর উপস্থিতি`} disabled={isPublished || busy} value={statuses[student.id] ?? "present"} onChange={(event) => { const value = event.target.value as "present" | "absent"; setStatuses((current) => ({ ...current, [student.id]: value })); if (value === "absent") setScores((current) => ({ ...current, [student.id]: "0" })); setDirty((current) => new Set(current).add(student.id)); }}><option value="present">উপস্থিত</option><option value="absent">অনুপস্থিত</option></SearchableSelect></td>
              <td><input className="exam-result-mark-input" aria-label={`${student.name}-এর নম্বর`} type="number" min="0" max={page.exam.totalMarks} step="0.01" disabled={isPublished || busy || statuses[student.id] === "absent"} value={scores[student.id] ?? ""} placeholder="নম্বর" onChange={(event) => { setScores((current) => ({ ...current, [student.id]: event.target.value })); setDirty((current) => new Set(current).add(student.id)); }}/></td>
            </tr>)}
            {!page.students.length && <tr><td colSpan={5} className="exam-results-empty">{search ? "এই নামে বা নম্বরে কাউকে পাওয়া যায়নি।" : "এই পরীক্ষার cohort-এ কোনো শিক্ষার্থী নেই।"}</td></tr>}
          </tbody></table>
        </div>
        <div className="exam-results-page-actions"><span>পৃষ্ঠা {new Intl.NumberFormat("bn-BD").format(pageNumber)} · {page.students.length} জন দেখানো হচ্ছে</span><div><button className="outline-button" type="button" disabled={busy || !history.length} onClick={() => { setCursor(history.at(-1)); setHistory((current) => current.slice(0, -1)); setPageNumber((current) => Math.max(1, current - 1)); }}>আগের ৫০ জন</button><button className="outline-button" type="button" disabled={busy || !nextCursor} onClick={() => { setHistory((current) => [...current, cursor]); setCursor(nextCursor ?? undefined); setPageNumber((current) => current + 1); }}>পরের ৫০ জন</button></div></div>
        {!isPublished && <button className="primary" type="submit" disabled={busy || !dirty.size}>নির্বাচিত পৃষ্ঠার নম্বর সংরক্ষণ</button>}
      </form>}
      {progress && <div className="import-progress" role="status" aria-live="polite"><div><strong>নম্বর Import হচ্ছে</strong><span>{new Intl.NumberFormat("bn-BD").format(progress.complete)} / {new Intl.NumberFormat("bn-BD").format(progress.total)} row · {new Intl.NumberFormat("bn-BD").format(progress.saved)} সংরক্ষিত</span></div><progress max={progress.total} value={progress.complete}/></div>}
      {message && <p className="notice" role="status">{message}</p>}
      {errors.length > 0 && <div className="bulk-errors"><div className="bulk-errors-head"><strong>যে row-গুলো যাচাই করতে হবে ({new Intl.NumberFormat("bn-BD").format(errors.length)})</strong><button type="button" className="outline-button" onClick={downloadErrors}><Download size={15}/> Error CSV</button></div>{errors.slice(0, 20).map((item, index) => <p key={`${item.rowNumber}-${index}`}>Row {item.rowNumber}: {item.message}</p>)}{errors.length > 20 && <small>অবশিষ্ট ভুলগুলো CSV-তে আছে।</small>}</div>}
      {isPublished ? <button className="outline-button exam-result-publish-button" type="button" disabled={busy} onClick={() => void publish("unpublish")}>ফল প্রকাশ বাতিল করে সম্পাদনা</button> : <button className="primary exam-result-publish-button" type="button" disabled={busy || !page.totalCount || page.entryCount !== page.totalCount} onClick={() => void publish("publish")}>সব নম্বর পূরণ হয়েছে · ফল প্রকাশ করুন</button>}
      {!isPublished && page.entryCount !== page.totalCount && <small className="exam-result-publish-hint">প্রকাশ করতে {Math.max(0, page.totalCount - page.entryCount)} জনের নম্বর বাকি। অনুপস্থিত হলে অবস্থা বেছে ০ দিন।</small>}
    </>}
    {!page && <p className="muted-text" role="status">{isFetching ? "শিক্ষার্থী roster আনা হচ্ছে…" : isError ? apiErrorMessage(error, "ফলাফল roster খোলা যায়নি") : "তথ্য পাওয়া যায়নি।"}</p>}
  </section>;
}
