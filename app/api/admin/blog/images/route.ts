import { json, user, sameOrigin } from "@/lib/http";
import { canManageBlog } from "@/lib/blog/access";
import { addBlogImage, listBlogImages } from "@/lib/blog/media";
export const runtime = "nodejs";
export async function GET(r: Request) {
  if (!(await canManageBlog((await user(r))?.id)))
    return json({ error: "Accès refusé." }, 403);
  return json({ images: await listBlogImages() });
}
export async function POST(r: Request) {
  if (!sameOrigin(r)) return json({ error: "Origine refusée." }, 403);
  if (!(await canManageBlog((await user(r))?.id)))
    return json({ error: "Accès refusé." }, 403);
  try {
    if (Number(r.headers.get("content-length") || 0) > 4200000)
      return json({ error: "3,8 Mo maximum." }, 413);
    const form = await r.formData(),
      file = form.get("file");
    if (!(file instanceof File) || file.size > 3800000)
      return json({ error: "Choisis une image de moins de 3,8 Mo." }, 400);
    return json(
      await addBlogImage(
        Buffer.from(await file.arrayBuffer()),
        String(form.get("alt") || ""),
      ),
    );
  } catch (e) {
    return json(
      { error: (e as Error).message || "Importation impossible." },
      400,
    );
  }
}
