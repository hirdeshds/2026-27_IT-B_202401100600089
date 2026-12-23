import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://interviewai.app";
  return [
    { url: `${base}/`, lastModified: new Date("2026-12-23") },
    { url: `${base}/login`, lastModified: new Date("2026-12-23") },
    { url: `${base}/signup`, lastModified: new Date("2026-12-23") },
    { url: `${base}/privacy`, lastModified: new Date("2026-12-23") },
    { url: `${base}/terms`, lastModified: new Date("2026-12-23") },
  ];
}
