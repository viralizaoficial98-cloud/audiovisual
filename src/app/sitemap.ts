import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { servicePages } from "@/content/pages";

const routes = [
  { path: "", priority: 1 },
  { path: "/sobre", priority: 0.6 },
  ...servicePages.map((p) => ({ path: p.path, priority: p.bookable ? 0.9 : 0.7 })),
  { path: "/portfolio", priority: 0.6 },
  { path: "/contactos", priority: 0.7 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return routes.map((r) => ({ url: `${site.url}${r.path}`, lastModified: now, changeFrequency: "monthly" as const, priority: r.priority }));
}
