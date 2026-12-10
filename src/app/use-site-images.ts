"use client";

import { useEffect, useState } from "react";
import { defaultSiteImages, type SiteImage, type SiteImageKey } from "@/lib/site-images";

export function useSiteImages() {
  const [images, setImages] = useState<SiteImage[]>(defaultSiteImages);
  useEffect(() => {
    let active = true;
    fetch("/api/site-images", { cache: "no-store" }).then((response) => response.ok ? response.json() : null).then((items: SiteImage[] | null) => {
      if (active && items) setImages(items);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  return (key: SiteImageKey) => images.find((image) => image.key === key) ?? defaultSiteImages.find((image) => image.key === key)!;
}
