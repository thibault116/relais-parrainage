import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import nodemailer from "nodemailer";
import { getMigrations } from "better-auth/db/migration";
if (process.env.DATABASE_URL || process.env.VERCEL) throw Error("Isolated local tests only");
const cwd = process.cwd(), dir = await mkdtemp(join(tmpdir(), "mentora-quick-login-"));
process.chdir(dir);
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.GMAIL_APP_PASSWORD = "FAKE-LOCAL-ONLY";
process.env.DISCORD_TICKET_APPLICATION_ID = "999999999999999999";
process.env.DISCORD_OAUTH_CLIENT_SECRET = "fixture-oauth-secret";
const { getAuth } = await import("../lib/auth");
const { database, query } = await import("../lib/db");
const { discordRedirect, socialLogins } = await import("../lib/social-login");
const sent: any[] = [];
nodemailer.createTransport = (() => ({ async sendMail(m: any) { sent.push(m); return { accepted: [m.to] }; }, close() {} })) as any;
let profile: any = {};
const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: any, init?: any) => {
  const url = decodeURIComponent(String(u?.url || u));
  if (url.includes("/oauth2/token")) {
    assert.equal(new URLSearchParams(String(init?.body)).get("redirect_uri"), discordRedirect);
    return Response.json({ access_token: "a", token_type: "Bearer", expires_in: 3600, scope: "identify email" });
  }
  if (url.includes("/users/@me")) return Response.json({ username: "membre", global_name: "Membre", avatar: null, discriminator: "0", ...profile });
  throw Error("Unexpected request " + url);
}) as any;
const base = "http://localhost:3000";
let ip = 1;
const call = (path: string, body?: unknown, cookie = "") => getAuth().handler(new Request(base + "/api/auth" + path, {
  method: body ? "POST" : "GET",
  headers: { "Content-Type": "application/json", Origin: base, "x-forwarded-for": `198.51.100.${ip++}`, ...(cookie ? { cookie } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
}));
const cookies = (r: Response) => r.headers.getSetCookie().map((v) => v.split(";")[0]).join("; ");
async function whoami(r: Response) { return (await (await call("/get-session", undefined, cookies(r))).json())?.user; }
async function code(email: string) { assert.equal((await call("/email-otp/send-verification-otp", { email, type: "sign-in" })).status, 200); return sent.at(-1).text.match(/: (\d{6})/)[1] as string; }
async function discord(p: any) {
  profile = p;
  const start = await call("/sign-in/social", { provider: "discord", callbackURL: "/", newUserCallbackURL: "/inscription", errorCallbackURL: "/?connexion=1", disableRedirect: true });
  const url = new URL((await start.json()).url);
  assert.equal(url.searchParams.get("redirect_uri"), discordRedirect);
  const state = url.searchParams.get("state")!;
  assert(!/^[\w-]{43}$/.test(state), "l'état de connexion ne doit pas ressembler à celui d'une liaison");
  return call(`/callback/discord?code=x&state=${state}`, undefined, cookies(start));
}
try {
  await (await getMigrations(getAuth().options)).runMigrations();
  await query("CREATE TABLE discord_account_links(user_id TEXT PRIMARY KEY,discord_id TEXT UNIQUE)");
  assert.deepEqual(socialLogins(), { discord: true, google: false });
  const password = "Local-original-password!";
  // Code : nouveau compte, mauvais code, usage unique
  let otp = await code("new@example.invalid");
  assert.equal(sent.at(-1).to, "new@example.invalid");
  assert.notEqual((await call("/sign-in/email-otp", { email: "new@example.invalid", otp: otp === "000000" ? "111111" : "000000" })).status, 200);
  let r = await call("/sign-in/email-otp", { email: "new@example.invalid", otp });
  assert.equal(r.status, 200); assert.equal((await whoami(r)).email, "new@example.invalid");
  assert.notEqual((await call("/sign-in/email-otp", { email: "new@example.invalid", otp })).status, 200, "usage unique");
  const stored = await query("SELECT value FROM verification"); assert(!JSON.stringify(stored).includes(otp));
  // Compte existant : même compte, ancien mot de passe retiré à la première preuve
  const old = await (await call("/sign-up/email", { name: "Ancien", email: "old@example.invalid", password })).json();
  r = await call("/sign-in/email-otp", { email: "old@example.invalid", otp: await code("old@example.invalid") });
  assert.equal((await whoami(r)).id, old.user.id);
  assert.notEqual((await call("/sign-in/email", { email: "old@example.invalid", password })).status, 200);
  // Discord déjà relié, e-mail différent : le compte du membre s'ouvre
  const linked = await (await call("/sign-up/email", { name: "Relie", email: "linked@example.invalid", password })).json();
  await query("INSERT INTO discord_account_links VALUES($1,$2)", [linked.user.id, "111111111111111111"]);
  r = await discord({ id: "111111111111111111", email: "other@example.invalid", verified: true });
  assert.equal(r.headers.get("location"), "/"); let me = await whoami(r);
  assert.equal(me.id, linked.user.id); assert.equal(me.email, "linked@example.invalid"); assert.equal(me.name, "Relie");
  assert.equal((await call("/sign-in/email", { email: "linked@example.invalid", password })).status, 200, "le mot de passe reste");
  assert(!JSON.stringify(await query('SELECT * FROM account')).includes('"accessToken":"a"'), "jetons chiffrés");
  // Nouveau Discord : questionnaire
  r = await discord({ id: "222222222222222222", email: "fresh@example.invalid", verified: true });
  assert.equal(r.headers.get("location"), "/inscription"); assert.equal((await whoami(r)).email, "fresh@example.invalid");
  r = await discord({ id: "222222222222222222", email: "fresh@example.invalid", verified: true });
  assert.equal(r.headers.get("location"), "/");
  // E-mail non vérifié, absent, ou appartenant à un autre compte : refus
  assert.match((await discord({ id: "333333333333333333", email: "x@example.invalid", verified: false })).headers.get("location")!, /error=email_not_found/);
  assert.match((await discord({ id: "333333333333333333" })).headers.get("location")!, /error=email_not_found/);
  await call("/sign-up/email", { name: "Autre", email: "taken@example.invalid", password });
  assert.match((await discord({ id: "444444444444444444", email: "taken@example.invalid", verified: true })).headers.get("location")!, /error=account_not_linked/);
  // Discord relié avant que le vrai propriétaire de l'e-mail ne reprenne le compte : il n'ouvre plus rien
  const claimed = await (await call("/sign-up/email", { name: "Repris", email: "claimed@example.invalid", password })).json();
  await query("INSERT INTO discord_account_links VALUES($1,$2)", [claimed.user.id, "555555555555555555"]);
  await call("/sign-in/email-otp", { email: "claimed@example.invalid", otp: await code("claimed@example.invalid") });
  assert.match((await discord({ id: "555555555555555555", email: "attacker@example.invalid", verified: true })).headers.get("location")!, /error=email_not_found/);
  // Même route de retour, triée par l'état
  const { GET } = await import("../app/api/discord-account/callback/route"); const { NextRequest } = await import("next/server");
  const back = await GET(new NextRequest(discordRedirect + "?code=x&state=" + "a".repeat(32)));
  assert.match(back.headers.get("location")!, /\/api\/auth\/callback\/discord\?code=x&state=a{32}$/);
  console.log("PASS code (nouveau, existant, usage unique, haché), Discord (relié, nouveau, refus, compte repris), tri du retour. Aucun envoi réel.");
} finally { globalThis.fetch = realFetch; (database() as DatabaseSync).close(); process.chdir(cwd); await rm(dir, { recursive: true, force: true }); }
