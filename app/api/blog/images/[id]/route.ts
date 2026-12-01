import { z } from "zod";
import { user, json } from "@/lib/http";
import { canReadBlog, canManageBlog } from "@/lib/blog/access";
import { query } from "@/lib/db";
import { imageIds } from "@/lib/blog/schema";
import { publishDue } from "@/lib/blog/store";
import { readProof } from "@/lib/blog/media";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  r: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const u = await user(r);
  if (!(await canReadBlog(u?.id)))
    return json({ error: "Image introuvable." }, 404);
  const id = (await params).id;
  if (!z.uuid().safeParse(id).success)
    return json({ error: "Image introuvable." }, 404);
  if (!(await canManageBlog(u?.id))) {
    await publishDue();
    const rows = await query(
      "SELECT published_data FROM blog_articles WHERE status IN ('published','scheduled') AND published_data IS NOT NULL AND deleted_at IS NULL",
    );
    if (
      !rows.some((row) =>
        imageIds(JSON.parse(String(row.published_data))).includes(id),
      )
    )
      return json({ error: "Image introuvable." }, 404);
  }
  const [image] = await query(
    "SELECT stored_path,mime FROM blog_images WHERE id=$1",
    [id],
  );
  if (!image) return json({ error: "Image introuvable." }, 404);
  const bytes = await readProof(String(image.stored_path));
  if (!bytes) return json({ error: "Image introuvable." }, 404);
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
