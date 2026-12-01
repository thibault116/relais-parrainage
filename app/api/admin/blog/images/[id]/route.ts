import { z } from "zod";
import { json, user, guard } from "@/lib/http";
import { canManageBlog } from "@/lib/blog/access";
import { removeBlogImage } from "@/lib/blog/media";
export async function DELETE(
  r: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const deny = await guard(r);
  if (deny) return deny;
  if (!(await canManageBlog((await user(r))?.id)))
    return json({ error: "Accès refusé." }, 403);
  try {
    await removeBlogImage(z.uuid().parse((await params).id));
    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 400);
  }
}
