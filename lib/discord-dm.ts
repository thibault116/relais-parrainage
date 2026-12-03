import { createHash } from "node:crypto";
import { query } from "./db";
import { SITE_ORIGIN } from "./site";
import { config } from "./discord-tickets/store";
import { discordApi, DiscordFailure, type DiscordApi } from "./discord-tickets/client";
import { discordAccountAllowed } from "./discord-account/access";
import { dmCategories, dmCategory } from "./discord-dm-options";
// A linked Discord account is one more subscribed device: it receives exactly the jobs queued for phones.
export const dmSubscription = (userId: string) => `discord-${userId}`;
export const isDmSubscription = (id: unknown) => String(id).startsWith("discord-");
export const dmConfigured = () => !!process.env.DISCORD_TICKET_BOT_TOKEN;
const now = () => new Date().toISOString();
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
export async function migrateDiscordDm() {
  await query(
    "CREATE TABLE IF NOT EXISTS discord_dm_settings(user_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 1,muted TEXT NOT NULL DEFAULT '[]',member INTEGER,checked_at TEXT NOT NULL DEFAULT '',error TEXT NOT NULL DEFAULT '',last_test_at TEXT NOT NULL DEFAULT '')",
  );
}
/** Accounts linked before private notifications existed. Never re-enables someone who opted out. */
export async function backfillDiscordDm() {
  for (const r of await query("SELECT user_id FROM discord_account_links")) await refreshDmSubscription(String(r.user_id));
}
/** Keeps the queue subscription aligned with the link and the member's choice. */
export async function refreshDmSubscription(userId: string) {
  const id = dmSubscription(userId);
  const [link] = await query("SELECT status FROM discord_account_links WHERE user_id=$1", [userId]);
  const [s] = await query("SELECT enabled FROM discord_dm_settings WHERE user_id=$1", [userId]);
  if (link && link.status !== "revoked" && (!s || Number(s.enabled))) {
    await query(
      "INSERT INTO push_subscriptions(id,user_id,endpoint,p256dh,auth,label,created_at) VALUES($1,$2,$3,'','','Discord',$4) ON CONFLICT DO NOTHING",
      [id, userId, `discord:${userId}`, now()],
    );
    return;
  }
  await query("DELETE FROM push_subscriptions WHERE id=$1", [id]);
  await query("DELETE FROM push_outbox WHERE subscription_id=$1 AND status<>'sent'", [id]);
}
const ensure = (userId: string) =>
  query("INSERT INTO discord_dm_settings(user_id) VALUES($1) ON CONFLICT DO NOTHING", [userId]);
export async function setGuildMember(userId: string, member: boolean) {
  await ensure(userId);
  await query("UPDATE discord_dm_settings SET member=$2,checked_at=$3 WHERE user_id=$1", [userId, member ? 1 : 0, now()]);
}
/** Returns true when the member has just been found on the server. An unavailable Discord changes nothing. */
export async function refreshGuildMember(userId: string, api: DiscordApi = discordApi) {
  const [link] = await query("SELECT discord_id FROM discord_account_links WHERE user_id=$1", [userId]);
  if (!link) return false;
  await ensure(userId);
  const [before] = await query("SELECT member FROM discord_dm_settings WHERE user_id=$1", [userId]);
  const absent = before?.member !== null && before?.member !== undefined && !Number(before.member);
  const claimed = await query(
    "UPDATE discord_dm_settings SET checked_at=$2 WHERE user_id=$1 AND checked_at<$3 RETURNING user_id",
    [userId, now(), ago(absent ? 15000 : 600000)],
  );
  if (!claimed.length) return false;
  const c = await config();
  if (!c) return false;
  try {
    await api(`/guilds/${c.guild_id}/members/${link.discord_id}`);
    await setGuildMember(userId, true);
    return absent;
  } catch (e) {
    if (e instanceof DiscordFailure && e.status === 404) await setGuildMember(userId, false);
    return false;
  }
}
const parseMuted = (value: unknown): string[] => {
  try {
    const list = JSON.parse(String(value || "[]"));
    return Array.isArray(list) ? list.filter((k) => dmCategories.some((c) => c.id === k)) : [];
  } catch {
    return [];
  }
};
export async function readDmSettings(userId: string) {
  const [s] = await query("SELECT * FROM discord_dm_settings WHERE user_id=$1", [userId]);
  return {
    enabled: !s || !!Number(s.enabled),
    muted: parseMuted(s?.muted),
    member: s?.member === null || s?.member === undefined ? null : !!Number(s.member),
    blocked: s?.error === "closed",
  };
}
export async function saveDmSettings(userId: string, enabled: boolean, muted: string[]) {
  await ensure(userId);
  await query("UPDATE discord_dm_settings SET enabled=$2,muted=$3 WHERE user_id=$1", [
    userId,
    enabled ? 1 : 0,
    JSON.stringify(parseMuted(JSON.stringify(muted))),
  ]);
  await refreshDmSubscription(userId);
}
// Member-written text must not become a disguised link or a heading in a message signed by the bot.
export const plain = (text: string) => text.replace(/[\\*_~`|<>[\]()#]/g, "\\$&");
export async function sendDm(
  userId: string,
  message: { title: string; body: string; url: string; nonce: string },
  api: DiscordApi = discordApi,
) {
  const [link] = await query("SELECT discord_id FROM discord_account_links WHERE user_id=$1 AND status<>'revoked'", [userId]);
  if (!link) return false;
  await ensure(userId);
  try {
    const channel = await api<{ id: string }>("/users/@me/channels", "POST", { recipient_id: String(link.discord_id) });
    const target = new URL(message.url, SITE_ORIGIN);
    await api(`/channels/${channel.id}/messages`, "POST", {
      allowed_mentions: { parse: [] },
      nonce: createHash("sha256").update(message.nonce).digest("hex").slice(0, 24),
      enforce_nonce: true,
      embeds: [
        {
          color: 0x883af5,
          title: plain(message.title).slice(0, 250),
          description: plain(message.body).slice(0, 2000),
          footer: { text: "Mentora · Réglages : Paramètres, Compte Discord", icon_url: `${SITE_ORIGIN}/icons/icon-192.png` },
        },
      ],
      components: [
        { type: 1, components: [{ type: 2, style: 5, label: "Ouvrir Mentora", url: target.origin === SITE_ORIGIN ? target.href : SITE_ORIGIN }] },
      ],
    });
    await query("UPDATE discord_dm_settings SET error='' WHERE user_id=$1", [userId]);
    return true;
  } catch (e) {
    if (e instanceof DiscordFailure && e.status === 403)
      await query("UPDATE discord_dm_settings SET error='closed',checked_at='' WHERE user_id=$1", [userId]);
    throw e;
  }
}
/** One queued notification. "skipped" and "failed" are final; a thrown error is retried by the queue. */
export async function deliverDm(
  job: Record<string, unknown>,
  content: () => Promise<{ title?: string; body?: string }>,
  api: DiscordApi = discordApi,
) {
  const userId = String(job.user_id);
  const s = await readDmSettings(userId);
  if (!s.enabled || s.muted.includes(dmCategory(String(job.kind))) || !(await discordAccountAllowed(userId))) return "skipped";
  const text = await content();
  try {
    const sent = await sendDm(
      userId,
      { title: text.title || "Nouvelle notification", body: text.body || "", url: String(job.url), nonce: String(job.id) },
      api,
    );
    return sent ? "sent" : "skipped";
  } catch (e) {
    if (e instanceof DiscordFailure && [400, 403, 404].includes(e.status)) return "failed";
    throw e;
  }
}
export async function testDm(userId: string, api: DiscordApi = discordApi) {
  await ensure(userId);
  const claimed = await query(
    "UPDATE discord_dm_settings SET last_test_at=$2 WHERE user_id=$1 AND last_test_at<$3 RETURNING user_id",
    [userId, now(), ago(60000)],
  );
  if (!claimed.length) return "wait";
  try {
    return (await sendDm(
      userId,
      {
        title: "Notification de test",
        body: "Tout fonctionne : tes notifications Mentora arrivent ici.",
        url: "/?mobile=settings&profileTab=appearance&settingsSection=discord#profile",
        nonce: `test:${userId}:${now()}`,
      },
      api,
    ))
      ? "sent"
      : "unlinked";
  } catch (e) {
    return e instanceof DiscordFailure && e.status === 403 ? "closed" : "unavailable";
  }
}
