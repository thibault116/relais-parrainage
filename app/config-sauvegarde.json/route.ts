import { tripAlarm } from "@/lib/lab/store";
export const runtime = "nodejs";
// Leurre : fausse sauvegarde avec une fausse clé, qui n'ouvre rien. Elle sert seulement à repérer un curieux.
export async function GET(request: Request) {
  await tripAlarm("Fausse sauvegarde de configuration ouverte", request).catch(() => {});
  return Response.json(
    { export_url: "/api/export/membres", export_key: "mentora_export_7Qd2vXk9Lr4TzB1n" },
    { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}
