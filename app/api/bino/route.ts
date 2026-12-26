import { json } from "@/lib/http";
import { readBino } from "@/lib/pepite/store";
export const runtime = "nodejs";
// Ce que Bino dit et répond : ces textes s'affichent chez tous les membres. Seul le compte principal les modifie (/api/admin/bino).
export async function GET() {
  try { return json({ config: await readBino() }); } catch { return json({ error: "Bino est indisponible." }, 503); }
}
