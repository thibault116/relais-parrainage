import { isCrmOwner } from "@/lib/crm";
import { json, user } from "@/lib/http";
import { guidePicture } from "@/lib/lab/guides";
export const runtime = "nodejs";
// En essai : quelques images choisies des guides, pour le compte administrateur principal seulement.
export async function GET(request: Request) {
  const u = await user(request);
  if (!u || !(await isCrmOwner(u))) return json({ error: "Accès réservé au compte administrateur principal." }, 403);
  const p = new URL(request.url).searchParams;
  const picture = await guidePicture(p.get("guide") || "", Number(p.get("n"))).catch(() => null);
  if (!picture) return json({ error: "Image indisponible." }, 404);
  return new Response(new Uint8Array(picture.bytes), { headers: { "Content-Type": picture.type, "Cache-Control": "private, max-age=86400" } });
}
