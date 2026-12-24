import { json } from "@/lib/http";
import { guidePicture } from "@/lib/lab/guides";
export const runtime = "nodejs";
// Public : seulement les quelques images choisies pour les extraits (lib/lab/guides.ts). Le reste des guides demande un compte.
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const picture = await guidePicture(p.get("guide") || "", Number(p.get("n"))).catch(() => null);
  if (!picture) return json({ error: "Image indisponible." }, 404);
  return new Response(new Uint8Array(picture.bytes), { headers: { "Content-Type": picture.type, "Cache-Control": "public, max-age=86400, s-maxage=604800" } });
}
