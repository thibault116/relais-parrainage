import { z } from "zod";
import { isCrmOwner } from "@/lib/crm";
import { guard, json, sameOrigin, user } from "@/lib/http";
import { query } from "@/lib/db";
import { detectChatMedia } from "@/lib/chat-media";
import { deleteProof, saveProof } from "@/lib/proof-storage";
import { alarms, archives, funnel, matchMentors, packs, readAlarms, recap, reviews, saveReview, saveStory, setArchive, stageUpload, stories, study } from "@/lib/lab/store";
export const runtime = "nodejs";
// Toute l'API de l'atelier est réservée au compte administrateur principal.
async function owner(request: Request) {
  const u = await user(request);
  return u && (await isCrmOwner(u)) ? u : null;
}
const denied = () => json({ error: "Accès réservé au compte administrateur principal." }, 403);
export async function GET(request: Request) {
  const u = await owner(request);
  if (!u) return denied();
  const p = new URL(request.url).searchParams,
    view = p.get("view");
  try {
    if (view === "status") {
      const list = await alarms();
      const response = json({ alarms: list.filter((a) => !Number(a.seen)).length });
      // Active la CSP stricte (proxy.ts) sur cet appareil seulement.
      if (p.get("csp") !== "off") response.headers.append("Set-Cookie", `mentora-lab=1; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax${process.env.VERCEL ? "; Secure" : ""}`);
      else response.headers.append("Set-Cookie", "mentora-lab=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax");
      return response;
    }
    if (view === "packs") return json(await packs());
    if (view === "reviews") return json({ reviews: await reviews({ ref: p.get("ref") || undefined, service: p.get("service") || undefined, mentorProfile: p.get("mentor") || undefined }) });
    if (view === "stories") return json({ stories: await stories() });
    if (view === "archives") return json({ archives: await archives(u.id) });
    if (view === "alarms") return json({ alarms: await alarms() });
    if (view === "study") return json(await study());
    if (view === "funnel") return json(await funnel(z.coerce.number().int().min(0).max(730).parse(p.get("days") || 30)));
    if (view === "recap") return json(await recap(u.id, z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/).parse(p.get("period"))));
    if (view === "match") return json({ mentors: await matchMentors(String(p.get("need")), String(p.get("taste")), String(p.get("time"))) });
    return json({ error: "Vue inconnue." }, 404);
  } catch {
    return json({ error: "Chargement impossible. Réessaie." }, 503);
  }
}
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review"), kind: z.enum(["service", "pair"]), ref: z.string().uuid(), rating: z.number().int().min(1).max(5), body: text(10, 300) }).strict(),
  z.object({ action: z.literal("story"), member: text(2, 60), before: text(10, 400), after: text(10, 400), consent: z.literal(true) }).strict(),
  z.object({ action: z.literal("story-publish"), id: z.string().uuid(), on: z.boolean() }).strict(),
  z.object({ action: z.literal("story-delete"), id: z.string().uuid() }).strict(),
  z.object({ action: z.literal("archive"), chat: z.string().min(1).max(80), on: z.boolean() }).strict(),
  z.object({ action: z.literal("alarms-read") }).strict(),
]);
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Origine refusée." }, 403);
  const u = await owner(request);
  if (!u) return denied();
  try {
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
      if (Number(request.headers.get("content-length")) > 4300000) return json({ error: "Photo trop volumineuse (4 Mo maximum)." }, 413);
      const file = (await request.formData()).get("file");
      if (!(file instanceof File) || !file.size || file.size > 4000000) return json({ error: "Choisis une photo de 4 Mo maximum." }, 400);
      const bytes = Buffer.from(await file.arrayBuffer()),
        media = detectChatMedia(bytes);
      if (media?.kind !== "photo") return json({ error: "Choisis une photo (JPG, PNG, WebP, GIF)." }, 400);
      const { id, stale } = await stageUpload(u.id, await saveProof(crypto.randomUUID(), bytes, media.mime), media.mime);
      await Promise.allSettled(stale.map(deleteProof));
      return json({ id }, 201);
    }
    const blocked = await guard(request);
    if (blocked) return blocked;
    const parsed = body.safeParse(await request.json());
    if (!parsed.success) return json({ error: "Vérifie les champs : il manque une information ou un texte est trop court." }, 400);
    const d = parsed.data;
    if (d.action === "review") {
      try {
        await saveReview(u.id, d.kind, d.ref, d.rating, d.body);
      } catch (e) {
        return json({ error: (e as Error).message }, 409);
      }
    } else if (d.action === "story") await saveStory(u.id, d);
    else if (d.action === "story-publish") await query("UPDATE lab_stories SET published=$1 WHERE id=$2 AND owner_id=$3", [d.on ? 1 : 0, d.id, u.id]);
    else if (d.action === "story-delete") await query("DELETE FROM lab_stories WHERE id=$1 AND owner_id=$2", [d.id, u.id]);
    else if (d.action === "archive") await setArchive(u.id, d.chat, d.on);
    else await readAlarms();
    return json({ ok: true });
  } catch {
    return json({ error: "Enregistrement impossible. Réessaie." }, 503);
  }
}
