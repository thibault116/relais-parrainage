import { z } from "zod";
import { isCrmOwner } from "@/lib/crm";
import { guard, json, sameOrigin, user } from "@/lib/http";
import { alarms, funnel, readAlarms, reviews, saveReview } from "@/lib/lab/store";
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
      return json({ alarms: list.filter((a) => !Number(a.seen)).length });
    }
    if (view === "reviews") return json({ reviews: await reviews({ ref: p.get("ref") || undefined, service: p.get("service") || undefined, mentorProfile: p.get("mentor") || undefined }) });
    if (view === "alarms") return json({ alarms: await alarms() });
    if (view === "funnel") return json(await funnel(z.coerce.number().int().min(0).max(730).parse(p.get("days") || 30)));
    return json({ error: "Vue inconnue." }, 404);
  } catch {
    return json({ error: "Chargement impossible. Réessaie." }, 503);
  }
}
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review"), kind: z.enum(["service", "pair"]), ref: z.string().uuid(), rating: z.number().int().min(1).max(5), body: text(10, 300) }).strict(),
  z.object({ action: z.literal("alarms-read") }).strict(),
  z.object({ action: z.literal("csp"), on: z.boolean() }).strict(),
]);
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Origine refusée." }, 403);
  const u = await owner(request);
  if (!u) return denied();
  try {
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
    } else if (d.action === "alarms-read") await readAlarms();
    const response = json({ ok: true });
    // Protection renforcée des pages (proxy.ts) : allumée ou éteinte sur cet appareil seulement.
    if (d.action === "csp") response.headers.append("Set-Cookie", `mentora-lab=${d.on ? 1 : ""}; Path=/; Max-Age=${d.on ? 2592000 : 0}; HttpOnly; SameSite=Lax${process.env.VERCEL ? "; Secure" : ""}`);
    return response;
  } catch {
    return json({ error: "Enregistrement impossible. Réessaie." }, 503);
  }
}
