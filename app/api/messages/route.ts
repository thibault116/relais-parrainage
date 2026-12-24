import { after } from "next/server";
import { guard, json, user, sameOrigin } from "@/lib/http";
import { query, inTransaction } from "@/lib/db";
import { canUseFeature } from "@/lib/beta";
import { isCrmOwner } from "@/lib/crm";
import {
  chatAccess,
  connectChat,
  listChats,
  messageDecorations,
  messageExtras,
  mobileMember,
  REACTIONS,
  sendPrivate,
} from "@/lib/mobile-space";
import {
  saveProof,
  readProof,
  deleteProof,
} from "@/lib/proof-storage";
import { runPushWorker } from "@/lib/push";
import { detectChatMedia, voiceLabel } from "@/lib/chat-media";
import { takeUpload } from "@/lib/lab/store";
import { z } from "zod";
export const runtime = "nodejs";
export const maxDuration = 60;
async function account(r: Request) {
  const u = await user(r);
  if (!u) throw Error("AUTH");
  if (!(await canUseFeature(u.id, "privateMessaging"))) throw Error("BETA");
  await mobileMember(u.id);
  return u;
}
function failure(e: unknown) {
  const code = String(e);
  return json(
    {
      error: code.includes("RATE")
        ? "Patiente quelques secondes avant de réessayer."
        : code.includes("BETA")
          ? "La messagerie privée est disponible en bêta."
          : code.includes("AUTH")
            ? "Connexion requise."
            : "Conversation indisponible ou action non autorisée.",
    },
    code.includes("AUTH") ? 401 : code.includes("RATE") ? 429 : 403,
  );
}
/** Lie un message à celui auquel il répond (même conversation uniquement). */
async function linkReply(chat: string, message: string, replyTo: string) {
  if (!/^[0-9a-f-]{36}$/i.test(replyTo)) return;
  await messageExtras();
  const [target] = await query("SELECT id FROM private_messages WHERE id=$1 AND chat_id=$2", [replyTo, chat]);
  if (target) await query("INSERT INTO private_message_replies(message_id,reply_to) VALUES($1,$2) ON CONFLICT(message_id) DO NOTHING", [message, replyTo]);
}
export async function GET(r: Request) {
  try {
    const u = await account(r),
      url = new URL(r.url),
      id = url.searchParams.get("chat"),
      file = url.searchParams.get("file");
    if (file) {
      const [m] = await query("SELECT * FROM private_messages WHERE id=$1", [
        file,
      ]);
      if (!m) throw Error("ACCESS");
      await chatAccess(u.id, String(m.chat_id));
      if (!m.file_path) throw Error("ACCESS");
      const content = await readProof(String(m.file_path));
      if (!content) throw Error("ACCESS");
      return new Response(content, {
        headers: {
          "Content-Type": String(m.file_mime),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "sandbox; default-src 'none'",
        },
      });
    }
    if (!id) return json({ chats: await listChats(u.id) });
    const c = await chatAccess(u.id, id);
    if (c.status !== "accepted")
      return json({ chat: c, messages: [], hasOlder: false });
    const before = url.searchParams.get("before") || "";
    await messageExtras();
    const rows = await query(
      `SELECT m.id,m.body,m.created_at,CASE WHEN m.author_id=$2 THEN 1 ELSE 0 END AS mine,CASE WHEN m.file_path IS NULL THEN 0 ELSE 1 END AS image,m.file_mime AS mime FROM private_messages m WHERE m.chat_id=$1 AND ($3='' OR EXISTS(SELECT 1 FROM private_messages ref WHERE ref.id=$3 AND ref.chat_id=$1 AND (m.created_at<ref.created_at OR (m.created_at=ref.created_at AND m.id<ref.id)))) AND m.created_at>COALESCE((SELECT cleared_at FROM private_chat_cleared x WHERE x.chat_id=$1 AND x.user_id=$2),'') ORDER BY m.created_at DESC,m.id DESC LIMIT 51`,
      [id, u.id, before],
    );
    const shown = rows.slice(0, 50).reverse();
    const { reactions, replies } = await messageDecorations(u.id, shown.map((m) => String(m.id)));
    return json({
      chat: { id: c.id, canSend: c.canSend, status: c.status },
      messages: shown.map((m) => ({ ...m, reactions: reactions.get(String(m.id)) || [], reply: replies.get(String(m.id)) || null })),
      hasOlder: rows.length > 50,
    });
  } catch (e) {
    return failure(e);
  }
}
export async function POST(r: Request) {
  let saved: string | undefined;
  try {
    if (!sameOrigin(r)) throw Error("ACCESS");
    const u = await account(r);
    if (r.headers.get("content-type")?.startsWith("multipart/form-data")) {
      if (Number(r.headers.get("content-length")) > 4300000)
        return json({ error: "Image trop volumineuse (4 Mo maximum)." }, 413);
      const form = await r.formData(),
        file = form.get("file"),
        id = String(form.get("chat") || ""),
        body = String(form.get("body") || "").trim(),
        replyTo = String(form.get("replyTo") || "");
      // Photo déjà envoyée pendant l'écriture du message (essai du compte principal).
      const staged = String(form.get("staged") || "");
      if (staged && /^[0-9a-f-]{36}$/i.test(staged) && body.length <= 3000 && await isCrmOwner(u)) {
        const target = await chatAccess(u.id, id);
        const ready = target.canSend ? await takeUpload(u.id, staged) : null;
        if (!ready) throw Error("ACCESS");
        saved = ready.path;
        const message = await sendPrivate(u.id, id, body || "Photo", ready);
        saved = undefined;
        await linkReply(id, message, replyTo);
        after(() => runPushWorker(message));
        return json({ ok: true }, 201);
      }
      if (!(file instanceof File) || file.size > 4000000 || body.length > 3000)
        throw Error("ACCESS");
      const c = await chatAccess(u.id, id);
      if (!c.canSend) throw Error("ACCESS");
      const bytes = Buffer.from(await file.arrayBuffer()),
        media = detectChatMedia(bytes);
      if (!media)
        return json({ error: "Choisis une photo (JPG, PNG, WebP, GIF) ou un message vocal." }, 400);
      const mime = media.mime;
      saved = await saveProof(crypto.randomUUID(), bytes, mime);
      const message = await sendPrivate(u.id, id, media.kind === "audio" ? voiceLabel(body) : body || "Photo", {
        path: saved,
        mime,
      });
      saved = undefined;
      await linkReply(id, message, replyTo);
      after(() => runPushWorker(message));
      return json({ ok: true }, 201);
    }
    const g = await guard(r);
    if (g) return g;
    const parsed = z
      .discriminatedUnion("action", [
        z.object({
          action: z.literal("connect"),
          profileId: z.string().uuid(),
        }),
        z.object({
          action: z.literal("send"),
          id: z.string().length(64),
          body: z.string().trim().min(1).max(3000),
          replyTo: z.string().uuid().optional(),
        }),
        z.object({
          action: z.literal("react"),
          id: z.string().length(64),
          message: z.string().uuid(),
          emoji: z.string().max(8),
        }),
        z.object({
          action: z.enum(["unsend", "clear"]),
          id: z.string().length(64),
          message: z.string().uuid().optional(),
        }),
        z.object({
          action: z.enum([
            "accept",
            "decline",
            "read",
            "pin",
            "block",
            "unblock",
          ]),
          id: z.string().length(64),
          value: z.boolean().optional(),
        }),
      ])
      .safeParse(await r.json());
    if (!parsed.success) return json({ error: "Données invalides." }, 400);
    const d = parsed.data;
    if (d.action === "connect") {
      const id = await connectChat(u.id, d.profileId, await isCrmOwner(u));
      after(() => runPushWorker(id));
      return json({ id }, 201);
    }
    const c = await chatAccess(u.id, d.id);
    if (d.action === "send") {
      const id = await sendPrivate(u.id, d.id, d.body);
      if (d.replyTo) await linkReply(d.id, id, d.replyTo);
      after(() => runPushWorker(id));
      return json({ ok: true }, 201);
    }
    if (d.action === "react") {
      if (c.status !== "accepted" || (d.emoji && !REACTIONS.includes(d.emoji))) throw Error("ACCESS");
      await messageExtras();
      const [m] = await query("SELECT id FROM private_messages WHERE id=$1 AND chat_id=$2", [d.message, d.id]);
      if (!m) throw Error("ACCESS");
      await query("DELETE FROM private_message_reactions WHERE message_id=$1 AND user_id=$2", [d.message, u.id]);
      if (d.emoji)
        await query("INSERT INTO private_message_reactions(message_id,user_id,emoji,created_at) VALUES($1,$2,$3,$4)", [d.message, u.id, d.emoji, new Date().toISOString()]);
      return json({ ok: true });
    }
    if (d.action === "unsend") {
      // Annuler l'envoi : son propre message, dans les 15 minutes, comme sur iPhone.
      await messageExtras();
      const [m] = await query("SELECT id,file_path,created_at FROM private_messages WHERE id=$1 AND chat_id=$2 AND author_id=$3", [d.message || "", d.id, u.id]);
      if (!m || Date.now() - new Date(String(m.created_at)).getTime() > 15 * 60000) throw Error("ACCESS");
      await query("DELETE FROM private_message_reactions WHERE message_id=$1", [String(m.id)]);
      await query("DELETE FROM private_message_replies WHERE message_id=$1", [String(m.id)]);
      await query("DELETE FROM private_messages WHERE id=$1", [String(m.id)]);
      if (m.file_path) await deleteProof(String(m.file_path)).catch(() => {});
      return json({ ok: true });
    }
    if (d.action === "clear") {
      // Supprimer la conversation pour soi : elle revient seulement si un nouveau message arrive.
      await messageExtras();
      const now = new Date().toISOString();
      await query(
        "INSERT INTO private_chat_cleared(user_id,chat_id,cleared_at) VALUES($1,$2,$3) ON CONFLICT(user_id,chat_id) DO UPDATE SET cleared_at=excluded.cleared_at",
        [u.id, d.id, now],
      );
      await query("UPDATE private_chat_preferences SET pinned=0 WHERE user_id=$1 AND chat_id=$2", [u.id, d.id]);
      return json({ ok: true });
    }
    if (d.action === "accept" || d.action === "decline") {
      const result = await query(
        `UPDATE private_chats SET status=$3 WHERE id=$1 AND (user_a=$2 OR user_b=$2) AND requested_by<>$2 AND status='pending' RETURNING id`,
        [d.id, u.id, d.action === "accept" ? "accepted" : "declined"],
      );
      if (!result.length) throw Error("ACCESS");
    }
    if (d.action === "block" || d.action === "unblock")
      await inTransaction(async (q) => {
        await q("UPDATE private_chats SET status=status WHERE id=$1", [d.id]);
        if (d.action === "block")
          await q(
            "INSERT INTO member_blocks(user_id,target_id) VALUES($1,$2) ON CONFLICT(user_id,target_id) DO NOTHING",
            [u.id, c.other],
          );
        else
          await q(
            "DELETE FROM member_blocks WHERE user_id=$1 AND target_id=$2",
            [u.id, c.other],
          );
      });
    if (d.action === "pin" || d.action === "read") {
      await query(
        `INSERT INTO private_chat_preferences(user_id,chat_id,pinned,read_at) VALUES($1,$2,0,'') ON CONFLICT(user_id,chat_id) DO NOTHING`,
        [u.id, d.id],
      );
      if (d.action === "pin")
        await query(
          "UPDATE private_chat_preferences SET pinned=$3 WHERE user_id=$1 AND chat_id=$2",
          [u.id, d.id, d.value ? 1 : 0],
        );
      else
        await query(
          "UPDATE private_chat_preferences SET read_at=$3 WHERE user_id=$1 AND chat_id=$2",
          [u.id, d.id, new Date().toISOString()],
        );
    }
    return json({ ok: true });
  } catch (e) {
    if (saved) await deleteProof(saved).catch(() => {});
    return failure(e);
  }
}
