import { requireBlogViewer } from "@/lib/blog/viewer";
import { query } from "@/lib/db";
import { publishDue } from "@/lib/blog/store";
import { SITE_ORIGIN } from "@/lib/site";
export const dynamic = "force-dynamic";
export async function GET() {
  await requireBlogViewer();
  await publishDue();
  const rows = await query(
    "SELECT published_slug,published_at,published_updated_at FROM blog_articles WHERE status IN ('published','scheduled') AND deleted_at IS NULL AND published_data IS NOT NULL ORDER BY published_at DESC",
  );
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    rows
      .map(
        (r) =>
          `<url><loc>${SITE_ORIGIN}/blog/${r.published_slug}</loc><lastmod>${r.published_updated_at||r.published_at}</lastmod></url>`,
      )
      .join("") +
    "</urlset>";
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
