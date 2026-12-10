import type { Metadata } from "next";

export function publicPageMetadata(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    ...(process.env.NEXT_PUBLIC_SITE_URL ? { alternates: { canonical: path } } : {}),
    openGraph: { title, description, type: "website", locale: "bn_BD" },
  };
}
