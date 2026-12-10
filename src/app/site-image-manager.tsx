"use client";

import { useEffect, useState } from "react";
import { ImageUp } from "lucide-react";
import { defaultSiteImages, type SiteImage, type SiteImageKey } from "@/lib/site-images";

export default function SiteImageManager({ pin }: { pin: string }) {
  const [images, setImages] = useState<SiteImage[]>(defaultSiteImages);
  const [files, setFiles] = useState<Partial<Record<SiteImageKey, File>>>({});
  const [alts, setAlts] = useState<Partial<Record<SiteImageKey, string>>>({});
  const [busy, setBusy] = useState<SiteImageKey | null>(null);
  const [message, setMessage] = useState("");

  async function refresh() {
    const response = await fetch("/api/site-images", { cache: "no-store" });
    if (response.ok) setImages(await response.json());
  }
  useEffect(() => {
    fetch("/api/site-images", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((items) => { if (items) setImages(items); })
      .catch(() => {});
  }, []);

  async function upload(key: SiteImageKey) {
    const file = files[key];
    if (!file) return;
    const image = images.find((item) => item.key === key)!;
    const form = new FormData();
    form.set("slot", key);
    form.set("file", file);
    form.set("alt", (alts[key] ?? image.alt).trim());
    setBusy(key);
    setMessage("");
    try {
      const response = await fetch("/api/site-images", { method: "POST", headers: { "x-edit-pin": pin }, body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "ছবি সংরক্ষণ করা যায়নি");
      await refresh();
      setFiles((current) => ({ ...current, [key]: undefined }));
      setMessage("ছবি সংরক্ষিত হয়েছে। নতুন ছবি এখন সাইটে দেখা যাবে।");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ছবি সংরক্ষণ করা যায়নি");
    } finally { setBusy(null); }
  }

  return <section className="card site-image-manager" aria-label="ওয়েবসাইটের ছবি পরিচালনা">
    <div className="card-head"><div><small>ওয়েবসাইটের ছবি</small><h2>ছবি পরিবর্তন করুন</h2></div><ImageUp size={23}/></div>
    <p>Hero, About, feature cards, মূল্যবোধের carousel, quote, গল্প, photo wall ও শেষের CTA-র ছবি আলাদাভাবে বদলান। JPEG, PNG বা WebP, সর্বোচ্চ ৮ MB।</p>
    {message && <p className="site-image-message" role="status">{message}</p>}
    <div className="site-image-grid">{images.map((image) => <div className="site-image-item" key={image.key}>
      <img loading="lazy" decoding="async" src={image.url} alt={image.alt}/>
      <div><strong>{image.label}</strong><small>{image.description}</small></div>
      <label>ছবি বেছে নিন<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFiles((current) => ({ ...current, [image.key]: event.target.files?.[0] }))}/></label>
      <label>ছবির বর্ণনা<input value={alts[image.key] ?? image.alt} onChange={(event) => setAlts((current) => ({ ...current, [image.key]: event.target.value }))} maxLength={180}/></label>
      <button className="primary" type="button" disabled={!files[image.key] || busy !== null || !pin} onClick={() => void upload(image.key)}>{busy === image.key ? "আপলোড হচ্ছে…" : "ছবি সংরক্ষণ করুন"}</button>
    </div>)}</div>
  </section>;
}
