import { isCrmOwner } from "@/lib/crm";
import { guard, json, sameOrigin, user } from "@/lib/http";
import { binoAction, changeBino, readBino } from "@/lib/pepite/store";
export const runtime = "nodejs";
// Réglages de Bino : lus et modifiés par le compte administrateur principal seulement.
async function owner(request: Request) {
  const u = await user(request);
  return u && (await isCrmOwner(u)) ? u : null;
}
const denied = () => json({ error: "Accès réservé au compte administrateur principal." }, 403);
export async function GET(request: Request) {
  if (!(await owner(request))) return denied();
  try { return json({ config: await readBino() }); } catch { return json({ error: "Chargement impossible. Réessaie." }, 503); }
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Origine refusée." }, 403);
  const u = await owner(request);
  if (!u) return denied();
  const blocked = await guard(request);
  if (blocked) return blocked;
  const parsed = binoAction.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message || "Demande invalide." }, 400);
  try {
    const result = await changeBino(parsed.data, u.id);
    return typeof result === "string" ? json({ error: result }, 409) : json({ config: result });
  } catch { return json({ error: "Enregistrement impossible. Réessaie." }, 503); }
}
