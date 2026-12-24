import type { MetadataRoute } from "next";
import { blogPublic } from "@/lib/blog/access";
import { query } from "@/lib/db";
import { publishDue } from "@/lib/blog/store";
import { memberGuides } from "@/lib/guides-catalog";
import { SITE_ORIGIN } from "@/lib/site";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [
    { url: SITE_ORIGIN, changeFrequency: "weekly", priority: 1 },
    { url: SITE_ORIGIN + "/guides", changeFrequency: "monthly", priority: 0.8 },
    ...memberGuides.map((g) => ({ url: SITE_ORIGIN + "/guides/" + g.slug, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
  if (!blogPublic()) return base;
  await publishDue();
  const rows = await query(
    "SELECT published_slug,published_at,published_updated_at FROM blog_articles WHERE status IN ('published','scheduled') AND deleted_at IS NULL AND published_data IS NOT NULL",
  );
  return [
    ...base,
    { url: SITE_ORIGIN + "/blog", changeFrequency: "daily", priority: 0.8 },
    ...rows.map((r) => ({
      url: SITE_ORIGIN + "/blog/" + r.published_slug,
      lastModified: String(r.published_updated_at||r.published_at),
    })),
  ];
}
