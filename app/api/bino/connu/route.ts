import { guard, json, user } from "@/lib/http";
import { binoKnown, meetBino } from "@/lib/lab/store";
export const runtime = "nodejs";
// Bino ne se présente qu'une fois par compte, même sur un autre appareil.
const signIn = () => json({ error: "Connecte-toi d’abord." }, 401);
export async function GET(request: Request) {
  const u = await user(request);
  if (!u) return signIn();
  try { return json({ known: await binoKnown(u.id) }); } catch { return json({ error: "Chargement impossible." }, 503); }
}
export async function POST(request: Request) {
  const blocked = await guard(request);
  if (blocked) return blocked;
  const u = await user(request);
  if (!u) return signIn();
  try { await meetBino(u.id); return json({ known: true }); } catch { return json({ error: "Enregistrement impossible." }, 503); }
}
