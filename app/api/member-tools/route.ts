import { z } from "zod";
import { detectChatMedia } from "@/lib/chat-media";
import { guard, json, sameOrigin, user } from "@/lib/http";
import { archives, bestPack, recap, setArchive, stageUpload } from "@/lib/member-tools";
import { deleteProof, saveProof } from "@/lib/proof-storage";
export const runtime = "nodejs";
// Bilan, conversations archivées et photos préparées : toujours pour la personne connectée, jamais pour une autre.
const period = z.string().regex(/^20\d{2}(-(0[1-9]|1[0-2]))?$/);
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams,
    view = p.get("view");
  try {
    if (view === "best-pack") return json({ best: await bestPack() });
    const u = await user(request);
    if (!u) return json({ error: "Connecte-toi pour continuer." }, 401);
    if (view === "archives") return json({ archives: await archives(u.id) });
    if (view === "recap") {
      const asked = period.safeParse(p.get("period"));
      return asked.success ? json(await recap(u.id, asked.data)) : json({ error: "Période invalide." }, 400);
    }
    return json({ error: "Vue inconnue." }, 404);
  } catch {
    return json({ error: "Chargement impossible. Réessaie." }, 503);
  }
}
const archive = z.object({ action: z.literal("archive"), chat: z.string().min(1).max(80), on: z.boolean() }).strict();
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Origine refusée." }, 403);
  const u = await user(request);
  if (!u) return json({ error: "Connecte-toi pour continuer." }, 401);
  let saved: string | undefined;
  try {
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
      if (Number(request.headers.get("content-length")) > 4300000) return json({ error: "Photo trop volumineuse (4 Mo maximum)." }, 413);
      const file = (await request.formData()).get("file");
      if (!(file instanceof File) || !file.size || file.size > 4000000) return json({ error: "Choisis une photo de 4 Mo maximum." }, 400);
      const bytes = Buffer.from(await file.arrayBuffer()),
        media = detectChatMedia(bytes);
      if (media?.kind !== "photo") return json({ error: "Choisis une photo (JPG, PNG, WebP, GIF)." }, 400);
      saved = await saveProof(crypto.randomUUID(), bytes, media.mime);
      const { id, stale } = await stageUpload(u.id, saved, media.mime);
      saved = undefined;
      await Promise.allSettled(stale.map(deleteProof));
      return json({ id }, 201);
    }
    const blocked = await guard(request);
    if (blocked) return blocked;
    const parsed = archive.safeParse(await request.json());
    if (!parsed.success) return json({ error: "Demande invalide." }, 400);
    await setArchive(u.id, parsed.data.chat, parsed.data.on);
    return json({ ok: true });
  } catch (e) {
    if (saved) await deleteProof(saved).catch(() => {});
    if ((e as Error).message === "LIMIT") return json({ error: "Trop de photos en attente. Réessaie plus tard." }, 429);
    return json({ error: "Enregistrement impossible. Réessaie." }, 503);
  }
}
