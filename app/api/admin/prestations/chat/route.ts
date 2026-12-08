import {scheduleServicePush} from "@/lib/monetization/service-push";
import { z } from "zod";
import { user, json, guard, sameOrigin } from "@/lib/http";
import {commerceActor} from "@/lib/monetization/access";
import { query } from "@/lib/monetization/db";
import { billingLive, moneyMode } from "@/lib/monetization/mode";
import {
  lock,
  moneyTransaction,
  serviceMessage,
  confirmService,
} from "@/lib/monetization/store";
import { saveProof, readProof, deleteProof } from "@/lib/proof-storage";
import { CHAT_MEDIA_MAX, detectChatMedia, voiceLabel } from "@/lib/chat-media";
export const runtime = "nodejs";
export const maxDuration = 60;
/** Photos et vocaux des conversations de prestation (table créée au premier usage). */
let filesReady: Promise<unknown> | null = null;
function ensureFiles() {
  filesReady ||= query(
    "CREATE TABLE IF NOT EXISTS money_service_message_files(message_id TEXT PRIMARY KEY,booking_id TEXT NOT NULL,stored_path TEXT NOT NULL,mime TEXT NOT NULL,created_at TEXT NOT NULL)",
  ).catch((e) => {
    filesReady = null;
    throw e;
  });
  return filesReady;
}
/** Nom et photo publics de l'autre membre de chaque prestation. */
async function counterparts(ids: string[]) {
  const unique = [...new Set(ids)];
  const out = new Map<string, { name: string; profileId: string | null; photo: boolean }>();
  if (!unique.length) return out;
  const rows = await query(
    `SELECT user_id,id,name,details,visible FROM profiles WHERE user_id IN (${unique.map((_, i) => `$${i + 1}`).join(",")})`,
    unique,
  );
  for (const p of rows) {
    let photo = false;
    try { photo = Number(p.visible) === 1 && !!JSON.parse(String(p.details || "{}")).photo; } catch {}
    out.set(String(p.user_id), { name: String(p.name || "Membre"), profileId: String(p.id), photo });
  }
  return out;
}
export async function GET(r: Request) {
  const u = await user(r);
  const actor=await commerceActor(u);
  if(!actor)return json({error:"Accès réservé aux membres."},403);
  const url = new URL(r.url);
  const fileId = url.searchParams.get("file");
  if (fileId) {
    await ensureFiles();
    const [f] = await query(
      "SELECT f.stored_path,f.mime FROM money_service_message_files f JOIN money_bookings b ON b.id=f.booking_id JOIN money_services s ON s.id=b.service_id WHERE f.message_id=$1 AND (b.owner_id=$2 OR s.owner_id=$2)",
      [fileId, u!.id],
    );
    const content = f ? await readProof(String(f.stored_path)) : null;
    if (!content) return json({ error: "Fichier introuvable." }, 404);
    return new Response(content, {
      headers: { "Content-Type": String(f.mime), "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'" },
    });
  }
  const id = url.searchParams.get("id");
  // Interface « Messages » (façon messagerie) : compte administrateur principal uniquement pour l'instant.
  const design = actor.owner ? "messages" : "classic";
  if (!id) {
    const rows = await query(
      "SELECT b.id,b.snapshot,b.status,b.created_at,b.owner_id AS buyer,s.owner_id AS mentor,MAX(m.created_at) AS last_at,(SELECT x.body FROM money_service_messages x WHERE x.booking_id=b.id ORDER BY x.created_at DESC,x.id DESC LIMIT 1) AS last_body,(SELECT x.role FROM money_service_messages x WHERE x.booking_id=b.id ORDER BY x.created_at DESC,x.id DESC LIMIT 1) AS last_role FROM money_bookings b JOIN money_services s ON s.id=b.service_id JOIN money_service_messages m ON m.booking_id=b.id WHERE (b.owner_id=$1 OR s.owner_id=$1) GROUP BY b.id,b.snapshot,b.status,b.created_at,b.owner_id,s.owner_id ORDER BY MAX(m.created_at) DESC",
      [u!.id],
    );
    const people = design === "messages" ? await counterparts(rows.map((b) => (b.mentor === u!.id ? String(b.buyer) : String(b.mentor)))) : new Map();
    return json({
      design,
      threads: rows.map(({ buyer, mentor, ...b }) => {
        const other = mentor === u!.id ? String(buyer) : String(mentor);
        return {
          ...b,
          snapshot: JSON.parse(String(b.snapshot)),
          ...(design === "messages"
            ? { viewerRole: mentor === u!.id ? "mentor" : "buyer", selfTest: buyer === mentor, counterpart: people.get(other) || { name: "Membre", profileId: null, photo: false } }
            : {}),
        };
      }),
    });
  }
  if (!z.string().uuid().safeParse(id).success)
    return json({ error: "Conversation introuvable." }, 404);
  const [b] = await query(
    "SELECT b.*,s.owner_id AS mentor,COALESCE(c.revision,0) AS revision FROM money_bookings b JOIN money_services s ON s.id=b.service_id LEFT JOIN money_service_completion c ON c.booking_id=b.id WHERE b.id=$1 AND (b.owner_id=$2 OR s.owner_id=$2)",
    [id, u!.id],
  );
  if (!b) return json({ error: "Conversation introuvable." }, 404);
  await ensureFiles();
  const messages = (
    await query(
      "SELECT m.id,m.role,m.kind,m.body,m.revision,m.created_at,f.mime AS file_mime FROM money_service_messages m LEFT JOIN money_service_message_files f ON f.message_id=m.id WHERE m.booking_id=$1 AND m.owner_id=$2 ORDER BY m.created_at,m.id",
      [id, String(b.owner_id)],
    )
  ).map(({ file_mime, ...m }) => ({ ...m, ...(file_mime ? { file: { url: `/api/admin/prestations/chat?file=${m.id}`, mime: String(file_mime) } } : {}) }));
  return json({
    design,
    ...(design === "messages" ? { counterpart: (await counterparts([b.mentor === u!.id ? String(b.owner_id) : String(b.mentor)])).get(b.mentor === u!.id ? String(b.owner_id) : String(b.mentor)) || { name: "Membre", profileId: null, photo: false } } : {}),
    mode: moneyMode(),
    viewerRole:b.mentor===u!.id?"mentor":"buyer",
    selfTest:actor.owner&&b.mentor===b.owner_id,
    canConfirm:b.owner_id===u!.id,
    booking: {
      id: b.id,
      title: JSON.parse(String(b.snapshot)).title,
      status: b.status,
      revision: Number(b.revision),
      credits: Number(b.credits),
      payoutCents: Number(b.payout_cents),
    },
    messages,
  });
}
export async function POST(r: Request) {
  const u = await user(r);
  const actor=await commerceActor(u);
  if(!actor)return json({error:"Accès réservé aux membres."},403);
  if (r.headers.get("content-type")?.startsWith("multipart/form-data")) {
    if (!sameOrigin(r)) return json({ error: "Origine de la requête refusée." }, 403);
    return sendFile(r, u!, actor.owner);
  }
  const denied = await guard(r);
  if (denied) return denied;
  try {
    const d = z
      .discriminatedUnion("action", [
        z
          .object({
            action: z.literal("send"),
            id: z.string().uuid(),
            role: z.enum(["mentor", "buyer"]),
            body: z.string().trim().min(1).max(3000),
            key: z.string().uuid(),
          })
          .strict(),
        z
          .object({
            action: z.literal("confirm"),
            id: z.string().uuid(),
            revision: z.number().int().positive(),
            yes: z.boolean(),
          })
          .strict(),
      ])
      .parse(await r.json());
    if (d.action === "confirm")
      await confirmService(u!.id, d.id, d.revision, d.yes);
    else
      await moneyTransaction(async (q) => {
        await lock(q, u!.id);
        const [b] = await q(
          "SELECT b.status,b.owner_id,s.owner_id AS mentor FROM money_bookings b JOIN money_services s ON s.id=b.service_id WHERE b.id=$1 AND (b.owner_id=$2 OR s.owner_id=$2)",
          [d.id, u!.id],
        );
        if (
          !b ||
          !["reserved", "accepted", "completion_pending", "completed"].includes(
            String(b.status),
          )
        )
          throw Error("Conversation indisponible.");
        const role = !(actor.owner&&b.mentor===b.owner_id)
          ? b.mentor === u!.id
            ? "mentor"
            : "buyer"
          : d.role;
        await serviceMessage(
          q,
          String(b.owner_id),
          d.id,
          role,
          "text",
          d.body,
          0,
          `text:${u!.id}:${d.id}:${d.key}`,
        );
      });
    scheduleServicePush();
    return json({ ok: true });
  } catch (e) {
    return json(
      {
        error:
          e instanceof z.ZodError ? "Message invalide." : (e as Error).message,
      },
      400,
    );
  }
}

/** Photo ou message vocal dans une conversation de prestation (compte administrateur principal pour l'instant). */
async function sendFile(r: Request, u: { id: string }, owner: boolean) {
  if (!owner) return json({ error: "Envoi de fichiers indisponible." }, 403);
  if (Number(r.headers.get("content-length")) > CHAT_MEDIA_MAX + 300_000) return json({ error: "Fichier trop volumineux (4 Mo maximum)." }, 413);
  let saved: string | undefined;
  try {
    const form = await r.formData();
    const d = z
      .object({ id: z.string().uuid(), role: z.enum(["mentor", "buyer"]), key: z.string().uuid(), body: z.string().max(3000) })
      .parse({ id: form.get("id"), role: form.get("role"), key: form.get("key"), body: String(form.get("body") || "").trim() });
    const file = form.get("file");
    if (!(file instanceof File) || file.size > CHAT_MEDIA_MAX) return json({ error: "Fichier trop volumineux (4 Mo maximum)." }, 413);
    const bytes = Buffer.from(await file.arrayBuffer());
    const media = detectChatMedia(bytes);
    if (!media) return json({ error: "Envoie une photo (JPG, PNG, WebP, GIF) ou un message vocal." }, 400);
    await ensureFiles();
    saved = await saveProof(crypto.randomUUID(), bytes, media.mime);
    const path = saved;
    const event = `file:${u.id}:${d.id}:${d.key}`;
    await moneyTransaction(async (q) => {
      await lock(q, u.id);
      const [b] = await q(
        "SELECT b.status,b.owner_id,s.owner_id AS mentor FROM money_bookings b JOIN money_services s ON s.id=b.service_id WHERE b.id=$1 AND (b.owner_id=$2 OR s.owner_id=$2)",
        [d.id, u.id],
      );
      if (!b || !["reserved", "accepted", "completion_pending", "completed"].includes(String(b.status))) throw Error("Conversation indisponible.");
      const role = b.mentor === b.owner_id ? d.role : b.mentor === u.id ? "mentor" : "buyer";
      const body = media.kind === "audio" ? voiceLabel(d.body) : d.body || "Photo";
      await serviceMessage(q, String(b.owner_id), d.id, role, media.kind, body, 0, event);
      const [m] = await q("SELECT id FROM money_service_messages WHERE event_key=$1", [event]);
      await q(
        "INSERT INTO money_service_message_files(message_id,booking_id,stored_path,mime,created_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(message_id) DO NOTHING",
        [String(m.id), d.id, path, media.mime, new Date().toISOString()],
      );
    });
    saved = undefined;
    scheduleServicePush();
    return json({ ok: true }, 201);
  } catch (e) {
    return json({ error: e instanceof z.ZodError ? "Message invalide." : (e as Error).message || "Envoi impossible." }, 400);
  } finally {
    if (saved) await deleteProof(saved).catch(() => {});
  }
}
