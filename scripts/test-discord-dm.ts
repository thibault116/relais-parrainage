import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database, query } from "../lib/db";
import { migratePush, removeSubscription, runPushWorker } from "../lib/push";
import { migrateDiscordAccounts } from "../lib/discord-account/store";
import { migrateDiscordTickets } from "../lib/discord-tickets/store";
import { backfillDiscordDm, deliverDm, dmSubscription, migrateDiscordDm, readDmSettings, refreshDmSubscription, refreshGuildMember, saveDmSettings, testDm } from "../lib/discord-dm";
import { dmCategory } from "../lib/discord-dm-options";
import { DiscordFailure, type DiscordApi } from "../lib/discord-tickets/client";
import { discordStep } from "../app/components/discord-link-banner";
if (process.env.DATABASE_URL || process.env.VERCEL) throw Error("Isolated local tests only.");
const cwd = process.cwd(), temp = mkdtempSync(join(tmpdir(), "mentora-dm-test-"));
process.chdir(temp);
delete process.env.DISCORD_TICKET_BOT_TOKEN;
try {
  for (const sql of [
    'CREATE TABLE "user"(id TEXT PRIMARY KEY,email TEXT)',
    "CREATE TABLE moderators(user_id TEXT PRIMARY KEY)",
    "CREATE TABLE crm_connections(owner_id TEXT)",
    "CREATE TABLE profile_blocks(user_id TEXT)",
    "CREATE TABLE beta_preferences(user_id TEXT PRIMARY KEY,enabled INTEGER)",
    "CREATE TABLE profiles(id TEXT,user_id TEXT)",
  ]) await query(sql);
  await migratePush(); await migrateDiscordTickets(); await migrateDiscordAccounts(); await migrateDiscordDm();
  const guild = "111111111111111111", discord = "222222222222222222";
  await query("INSERT INTO discord_ticket_config(id,guild_id,panel_channel,owner_id,bot_id,updated_at) VALUES('main',$1,'c','o','b','now')", [guild]);
  await query("INSERT INTO profiles VALUES('p','a')");
  await query("INSERT INTO discord_account_links(user_id,discord_id,username,token_cipher,generation,created_at) VALUES('a',$1,'A','x','g','now')", [discord]);
  const subs = () => query("SELECT * FROM push_subscriptions WHERE user_id='a'");
  await backfillDiscordDm(); await backfillDiscordDm();
  assert.equal((await subs()).length, 1);
  await removeSubscription("a");
  assert.equal((await subs()).length, 1, "Removing phones keeps Discord");
  let fail = 0, member = true; const posts: any[] = [];
  const api: DiscordApi = async <T>(path: string, method = "GET", body?: any) => {
    if (path === `/guilds/${guild}/members/${discord}`) { if (!member) throw new DiscordFailure(404); return {} as T; }
    if (path === "/users/@me/channels") { assert.deepEqual(body, { recipient_id: discord }); return { id: "333333333333333333" } as T; }
    assert.equal(path, "/channels/333333333333333333/messages"); assert.equal(method, "POST");
    if (fail) throw new DiscordFailure(fail, fail === 403 ? 50007 : undefined);
    posts.push(body); return { id: "4" } as T;
  };
  const job = { id: "job", user_id: "a", kind: "request_received", url: "/?profileTab=requests#profile" };
  const content = async () => ({ title: "Nouvelle demande", body: "[Clique](https://evil.example) @everyone" });
  assert.equal(await deliverDm(job, content, api), "sent");
  assert.deepEqual(posts[0].allowed_mentions, { parse: [] });
  assert(!posts[0].embeds[0].description.includes("[Clique]("));
  assert.equal(posts[0].components[0].components[0].url, "https://www.mentora-resell.app/?profileTab=requests#profile");
  await saveDmSettings("a", true, ["requests", "unknown"]);
  assert.deepEqual((await readDmSettings("a")).muted, ["requests"]);
  assert.equal(await deliverDm(job, content, api), "skipped");
  assert.equal(await deliverDm({ ...job, kind: "private_message" }, content, api), "sent");
  fail = 403;
  assert.equal(await deliverDm({ ...job, kind: "task_added" }, content, api), "failed");
  assert((await readDmSettings("a")).blocked);
  fail = 500;
  await assert.rejects(() => deliverDm({ ...job, kind: "task_added" }, content, api));
  fail = 0;
  assert.equal(await testDm("a", api), "sent"); assert.equal(await testDm("a", api), "wait");
  assert(!(await readDmSettings("a")).blocked);
  await query("INSERT INTO profile_blocks VALUES('a')");
  assert.equal(await deliverDm({ ...job, kind: "task_added" }, content, api), "skipped");
  await query("DELETE FROM profile_blocks");
  // Membership: absent, then found after joining; an outage changes nothing.
  member = false; await query("UPDATE discord_dm_settings SET checked_at=''");
  assert.equal(await refreshGuildMember("a", api), false); assert.equal((await readDmSettings("a")).member, false);
  member = true; assert.equal(await refreshGuildMember("a", api), false, "rate limited");
  await query("UPDATE discord_dm_settings SET checked_at=''");
  assert.equal(await refreshGuildMember("a", api), true); assert.equal((await readDmSettings("a")).member, true);
  // Without a bot token the queue waits instead of failing.
  await query("INSERT INTO push_outbox(id,subscription_id,user_id,event_id,kind,url,created_at) VALUES('q',$1,'a','e','private_message','/',$2)", [dmSubscription("a"), new Date().toISOString()]);
  await runPushWorker(); assert.equal((await query("SELECT status FROM push_outbox"))[0].status, "pending");
  await saveDmSettings("a", false, []);
  assert.equal((await subs()).length, 0); assert.equal((await query("SELECT id FROM push_outbox")).length, 0);
  await backfillDiscordDm(); assert.equal((await subs()).length, 0, "Opt-out survives deployments");
  await saveDmSettings("a", true, []); assert.equal((await subs()).length, 1);
  await query("UPDATE discord_account_links SET status='revoked'"); await refreshDmSubscription("a"); assert.equal((await subs()).length, 0);
  assert.equal(dmCategory("service_message"), "services"); assert.equal(dmCategory("credit_gift_live"), "account");
  const account = { status: "linked" };
  assert.equal(discordStep({ linked: false }), "link");
  assert.equal(discordStep({ linked: true, account: { status: "revoked" } }), "link");
  assert.equal(discordStep({ linked: true, account, dm: { member: false } }), "join");
  assert.equal(discordStep({ linked: true, account, dm: { member: null } }), "done");
  assert.equal(discordStep({ linked: true, account, dm: { member: true } }), "done");
  console.log("PASS Discord private notifications: link, choices, opt-out, refusals, retries, escaping, membership, banner steps. No external message sent.");
} finally {
  const db = database(); if ("close" in db) db.close();
  process.chdir(cwd); rmSync(temp, { recursive: true, force: true });
}
