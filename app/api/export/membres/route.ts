import { json } from "@/lib/http";
import { tripAlarm } from "@/lib/lab/store";
export const runtime = "nodejs";
// Leurre : cette fonction n'exporte rien et n'est liée nulle part. Tout appel est une alerte pour le compte principal.
async function trap(request: Request) {
  const key = new URL(request.url).searchParams.get("key") || request.headers.get("authorization") || "";
  await tripAlarm(key.includes("mentora_export_7Qd2") ? "Fausse clé utilisée sur le faux export" : "Faux export des membres appelé", request).catch(() => {});
  return json({ error: "Clé d’export invalide." }, 401);
}
export { trap as GET, trap as POST };
