import {after} from "next/server";
import {dispatchNewsletter} from "@/lib/blog/newsletter-dispatch";
import { dispatchBlogSchedules } from "@/lib/blog/scheduler";
import { query } from "@/lib/db";
import { z } from "zod";
import { sameOrigin, json, user } from "@/lib/http";
import { canManageBlog } from "@/lib/blog/access";
import {
  adminArticles,
  articleAction,
  BlogError,
  createArticle,
  getArticle,
  saveArticle,
} from "@/lib/blog/store";
export const runtime = "nodejs";
const failure = (e: unknown) =>
  json(
    {
      error:
        e instanceof BlogError
          ? e.message
          : "Le blog est temporairement indisponible. Ton texte local est conservé.",
    },
    e instanceof BlogError ? e.status : 400,
  );
export async function GET(r: Request) {
  const u = await user(r);
  if (!(await canManageBlog(u?.id)))
    return json({ error: "Accès refusé." }, 403);
  try {
    const id = new URL(r.url).searchParams.get("id");
    if (id && !z.uuid().safeParse(id).success)
      return json({ error: "Article invalide." }, 400);
    if (process.env.VERCEL) await dispatchBlogSchedules();
    return json(
      id
        ? { article: await getArticle(id) }
        : { articles: await adminArticles() },
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(r: Request) {
  if (!sameOrigin(r)) return json({ error: "Origine refusée." }, 403);
  if (Number(r.headers.get("content-length") || 0) > 1500000)
    return json({ error: "Article trop volumineux." }, 413);
  const u = await user(r);
  if (!(await canManageBlog(u?.id)))
    return json({ error: "Accès refusé." }, 403);
  try {
    const text = await r.text();
    if (Buffer.byteLength(text) > 1500000)
      return json({ error: "Article trop volumineux." }, 413);
    const d = JSON.parse(text);
    if (d.action === "create") return json({ article: await createArticle() });
    const id = z.uuid().parse(d.id),
      revision = z.number().int().positive().parse(d.revision),
      key = z.uuid().parse(d.key);
    if (d.action === "save")
      return json({ article: await saveArticle(id, d.article, revision, key) });
    const action = z
      .enum([
        "publish",
        "date",
        "schedule",
        "unpublish",
        "duplicate",
        "delete",
        "restore",
      ])
      .parse(d.action);
    const article = await articleAction(
      id,
      action,
      revision,
      key,
      typeof d.schedule === "string" ? d.schedule : undefined,
    );
    if (action === "schedule" && process.env.VERCEL) {
      await dispatchBlogSchedules();
      const [job] = await query(
        "SELECT state FROM blog_schedule_jobs WHERE id=$1",
        [key],
      );
      if (!["registered", "completed"].includes(String(job?.state)))
        return json(
          {
            error:
              "La programmation est enregistrée, mais le déclencheur n’est pas confirmé. Réessaie la programmation.",
          },
          503,
        );
    }
    if(action==="publish"&&process.env.VERCEL)after(()=>dispatchNewsletter());
    return json({ article });
  } catch (e) {
    return failure(e);
  }
}
