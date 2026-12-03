import {actor,failure} from "@/lib/discord-account/http";
import { json, guard } from "@/lib/http";
import {
  begin,
  read,
  refreshMembership,
  sync,
  unlink,
} from "@/lib/discord-account/service";
import { NextResponse } from "next/server";
import { saveDmSettings, testDm } from "@/lib/discord-dm";
import { dmCategories } from "@/lib/discord-dm-options";
const dmErrors: Record<string, string> = {
  wait: "Un test vient d’être envoyé. Patiente une minute.",
  unlinked: "Relie d’abord ton compte Discord.",
  closed: "Discord refuse les messages privés du bot. Rejoins le serveur Mentora et autorise les messages privés de ses membres.",
  unavailable: "Discord est temporairement indisponible. Réessaie.",
};
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(r: Request) {
  const a = await actor(r);
  if (!a) return json({ error: "Connecte-toi à Mentora." }, 401);
  try {
    await refreshMembership(a);
    return json(await read(a));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(r: Request) {
  const denied = await guard(r);
  if (denied) return denied;
  const a = await actor(r);
  if (!a) return json({ error: "Connecte-toi à Mentora." }, 401);
  try {
    const d = await r.json();
    if (d.action === "sync") {
      await sync(a);
      return json(await read(a));
    }
    if (d.action === "unlink") {
      await unlink(a);
      return json(await read(a));
    }
    if (d.action === "dm") {
      const ids = dmCategories.map((c) => c.id);
      if (typeof d.enabled !== "boolean" || !Array.isArray(d.muted) || d.muted.some((k: unknown) => !ids.includes(String(k))))
        return json({ error: "Préférence invalide." }, 400);
      await read(a);
      await saveDmSettings(a.id, d.enabled, d.muted.map(String));
      return json(await read(a));
    }
    if (d.action === "dm-test") {
      await read(a);
      const result = await testDm(a.id);
      if (result !== "sent") return json({ error: dmErrors[result] }, result === "wait" ? 429 : 400);
      return json(await read(a));
    }
    if (d.action === "connect") {
      const start = await begin(a);
      const out = NextResponse.json(
        { url: start.url },
        { headers: { "Cache-Control": "private, no-store" } },
      );
      out.cookies.set("mentora-discord-flow", start.cookie, {
        httpOnly: true,
        secure: new URL(r.url).protocol === "https:",
        sameSite: "lax",
        path: "/api/discord-account",
        maxAge: 600,
      });
      return out;
    }
    return json({ error: "Action inconnue." }, 400);
  } catch (e) {
    return failure(e);
  }
}
