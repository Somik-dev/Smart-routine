"use client";

import { useEffect, useState } from "react";
import { defaultHomepageContent, normalizeHomepageContent, type HomepageContent } from "@/lib/homepage-content";

export function useHomepageContent() {
  const [content, setContent] = useState<HomepageContent>(() => normalizeHomepageContent(defaultHomepageContent));
  useEffect(() => {
    let active = true;
    fetch("/api/homepage-content", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((value) => { if (active && value) setContent(normalizeHomepageContent(value)); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  return content;
}
