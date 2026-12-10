import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const sitemap = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: ["/", "/routine", "/exam-routine", "/announcements", "/student-lookup"], disallow: ["/dashboard", "/student-login", "/api/"] }],
    ...(sitemap ? { sitemap: `${sitemap}/sitemap.xml` } : {}),
  };
}
