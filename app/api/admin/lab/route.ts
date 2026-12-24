import { z } from "zod";
import { isCrmOwner } from "@/lib/crm";
import { guard, json, sameOrigin, user } from "@/lib/http";
import { alarms, funnel, readAlarms, removeReview } from "@/lib/lab/store";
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
    if (view === "alarms") return json({ alarms: await alarms() });
    if (view === "funnel") return json(await funnel(z.coerce.number().int().min(0).max(730).parse(p.get("days") || 30)));
    return json({ error: "Vue inconnue." }, 404);
  } catch {
    return json({ error: "Chargement impossible. Réessaie." }, 503);
  }
}
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review-remove"), id: z.string().uuid() }).strict(),
  z.object({ action: z.literal("alarms-read") }).strict(),
]);
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Origine refusée." }, 403);
  const u = await owner(request);
  if (!u) return denied();
  try {
    const blocked = await guard(request);
    if (blocked) return blocked;
    const parsed = body.safeParse(await request.json());
    if (!parsed.success) return json({ error: "Demande invalide." }, 400);
    if (parsed.data.action === "review-remove") await removeReview(parsed.data.id);
    else await readAlarms();
    return json({ ok: true });
  } catch {
    return json({ error: "Enregistrement impossible. Réessaie." }, 503);
  }
}
