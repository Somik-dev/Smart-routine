"use client";

import { useEffect, useState } from "react";
import { Check, RotateCcw, Save } from "lucide-react";
import { defaultHomepageContent, homepageContentSections, normalizeHomepageContent, type HomepageContent } from "@/lib/homepage-content";

function valueAt(content: HomepageContent, path: string) {
  return path.split(".").reduce<unknown>((value, part) => {
    if (!value || typeof value !== "object") return undefined;
    return (value as Record<string, unknown>)[part];
  }, content) as string | undefined;
}

function setValue(content: HomepageContent, path: string, nextValue: string): HomepageContent {
  const copy = structuredClone(content) as unknown as Record<string, unknown>;
  const parts = path.split(".");
  let cursor = copy;
  for (const part of parts.slice(0, -1)) cursor = cursor[part] as Record<string, unknown>;
  cursor[parts.at(-1)!] = nextValue;
  return copy as unknown as HomepageContent;
}

export default function HomepageContentManager({ pin }: { pin: string }) {
  const [content, setContent] = useState<HomepageContent>(() => normalizeHomepageContent(defaultHomepageContent));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/homepage-content", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((value) => { if (value) setContent(normalizeHomepageContent(value)); })
      .catch(() => setMessage("আগের লেখা পাওয়া যায়নি; ডিফল্ট লেখা দেখানো হচ্ছে।"))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    if (!pin) { setMessage("কমপক্ষে ১২ অক্ষরের Admin edit PIN লিখুন।"); return; }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/homepage-content", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-edit-pin": pin },
        body: JSON.stringify(content),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "হোমপেজের লেখা সংরক্ষণ করা যায়নি");
      setContent(normalizeHomepageContent(result.content));
      setMessage("হোমপেজের সব লেখা সংরক্ষিত হয়েছে। সাইট রিফ্রেশ করলে পরিবর্তন দেখা যাবে।");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "হোমপেজের লেখা সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  }

  return <section className="card homepage-content-manager" aria-label="হোমপেজের লেখা পরিচালনা">
    <div className="card-head"><div><small>হোমপেজের কনটেন্ট</small><h2>লেখা ও শিরোনাম পরিবর্তন করুন</h2></div><Check size={22}/></div>
    <p>Overlake-এর section flow অনুসারে হেডার, স্লাইড, About, feature, মূল্যবোধের carousel, গল্প, planner, খবর ও footer-এর লেখা এখানে বদলে MongoDB-তে সংরক্ষণ করুন।</p>
    {message && <p className="site-image-message" role="status">{message}</p>}
    {loading ? <p>হোমপেজের লেখা লোড হচ্ছে…</p> : <div className="homepage-content-sections">{homepageContentSections.map((section, index) => <details key={section.title} open={index === 0}>
      <summary>{section.title}</summary>
      <div className="homepage-content-fields">{(section.fields as readonly (readonly [string, string])[]).map(([path, label]) => {
        const value = valueAt(content, path) ?? "";
        const multiline = /বিবরণ|উক্তি|পরিচিতি|ছোট বার্তা/.test(label);
        return <label key={path}>{label}{multiline
          ? <textarea value={value} maxLength={1200} rows={3} onChange={(event) => setContent((current) => setValue(current, path, event.target.value))}/>
          : <input value={value} maxLength={1200} onChange={(event) => setContent((current) => setValue(current, path, event.target.value))}/>}</label>;
      })}</div>
    </details>)}</div>}
    <div className="homepage-content-actions">
      <button type="button" className="outline-button" onClick={() => { setContent(normalizeHomepageContent(defaultHomepageContent)); setMessage("ডিফল্ট লেখা ফিরেছে। সংরক্ষণ করলে সাইটে প্রয়োগ হবে।"); }}><RotateCcw size={16}/>ডিফল্ট লেখা</button>
      <button type="button" className="primary" disabled={loading || saving} onClick={() => void save()}><Save size={16}/>{saving ? "সংরক্ষণ হচ্ছে…" : "সব লেখা সংরক্ষণ"}</button>
    </div>
  </section>;
}
