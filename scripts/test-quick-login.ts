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
const { generateKeyPairSync, sign, verify } = await import("node:crypto");
const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
Object.assign(process.env, { GOOGLE_LOGIN_LOCAL: "1", APPLE_CLIENT_ID: "app.mentora.fixture", APPLE_TEAM_ID: "TEAMFIXTUR", APPLE_KEY_ID: "KEYFIXTURE",
  APPLE_PRIVATE_KEY: String(pair.privateKey.export({ type: "pkcs8", format: "pem" })).replace(/\n/g, "\\n") });
const { getAuth } = await import("../lib/auth");
const { database, query } = await import("../lib/db");
const { appleSecret, discordRedirect, socialLogins } = await import("../lib/social-login");
const sent: any[] = [];
nodemailer.createTransport = (() => ({ async sendMail(m: any) { sent.push(m); return { accepted: [m.to] }; }, close() {} })) as any;
let profile: any = {};
const { GOOGLE_CLIENT_ID, googleAddress, googleReturn, readGoogleReturn, withError } = await import("../lib/google-login");
const google = generateKeyPairSync("rsa", { modulusLength: 2048 }), stranger = generateKeyPairSync("rsa", { modulusLength: 2048 });
/** Preuve d'identité comme Google l'envoie, signée par une fausse clé locale. */
function googleToken(claims: any, key = google.privateKey) {
  const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url"), now = Math.floor(Date.now() / 1000);
  const body = `${part({ alg: "RS256", kid: "k1" })}.${part({ iss: "https://accounts.google.com", aud: GOOGLE_CLIENT_ID, iat: now, exp: now + 3600, nonce: "n1", email_verified: true, name: "Goo Gle", ...claims })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), key).toString("base64url")}`;
}
const byGoogle = (claims: any, key?: any, nonce = "n1") => call("/sign-in/social", { provider: "google", idToken: { token: googleToken(claims, key), nonce } });
const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: any, init?: any) => {
  const url = decodeURIComponent(String(u?.url || u));
  if (url.includes("/oauth2/token")) {
    assert.equal(new URLSearchParams(String(init?.body)).get("redirect_uri"), discordRedirect);
    return Response.json({ access_token: "a", token_type: "Bearer", expires_in: 3600, scope: "identify email" });
  }
  if (url.includes("/oauth2/v3/certs")) return Response.json({ keys: [{ ...google.publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" }] });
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
  assert.deepEqual(socialLogins(), { discord: true, google: true, apple: true });
  const password = "Local-original-password!";
  // Plus de code par e-mail
  assert.equal((await call("/email-otp/send-verification-otp", { email: "new@example.invalid", type: "sign-in" })).status, 404);
  assert.equal(sent.length, 0);
  // Google et Apple : bonne adresse de départ et de retour, secret Apple signé, clé illisible = bouton masqué
  const g = new URL(googleAddress("s1", "n1"));
  assert.equal(g.host, "accounts.google.com"); assert.equal(g.searchParams.get("redirect_uri"), googleReturn); assert.equal(g.searchParams.get("response_type"), "id_token");
  assert.deepEqual(readGoogleReturn("#state=s1&id_token=t", { state: "s1" }), { token: "t" });
  assert.equal(readGoogleReturn("#state=autre&id_token=t", { state: "s1" }).error, "expired"); assert.equal(readGoogleReturn("#state=s1&id_token=t", null).error, "expired");
  assert.equal(readGoogleReturn("#state=s1&error=access_denied", { state: "s1" }).error, "access_denied");
  assert.equal(withError("/?mobile=settings#profile", "x"), "/?mobile=settings&error=x#profile");
  let gr = await byGoogle({ sub: "g1", email: "google@example.invalid" });
  assert.equal(gr.status, 200); const gid = (await whoami(gr)).id; assert.equal((await whoami(gr)).email, "google@example.invalid");
  gr = await byGoogle({ sub: "g1", email: "google@example.invalid" }); assert.equal((await whoami(gr)).id, gid, "même compte au retour");
  // Refus : mauvais nonce, autre application, fausse signature, preuve expirée
  assert.equal((await byGoogle({ sub: "g2", email: "b@example.invalid" }, undefined, "n2")).status, 401);
  assert.equal((await byGoogle({ sub: "g2", email: "b@example.invalid", aud: "autre" })).status, 401);
  assert.equal((await byGoogle({ sub: "g2", email: "b@example.invalid" }, stranger.privateKey)).status, 401);
  assert.equal((await byGoogle({ sub: "g2", email: "b@example.invalid", iat: 1, exp: 2 })).status, 401);
  // Compte existant avec mot de passe : pas d'ouverture sans preuve, mais liaison possible une fois connecté
  const own = await call("/sign-up/email", { name: "Avec mdp", email: "mdp@example.invalid", password });
  gr = await byGoogle({ sub: "g3", email: "mdp@example.invalid" }); assert.equal(gr.status, 401); assert.equal((await gr.json()).message, "account not linked");
  assert.equal((await call("/link-social", { provider: "google", idToken: { token: googleToken({ sub: "g3", email: "autre@example.invalid" }), nonce: "n1" } }, cookies(own))).status, 200);
  gr = await byGoogle({ sub: "g3", email: "autre@example.invalid" }); assert.equal((await whoami(gr)).email, "mdp@example.invalid");
  for (const [provider, host] of [["apple", "appleid.apple.com"]]) {
    const url = new URL((await (await call("/sign-in/social", { provider, callbackURL: "/", disableRedirect: true })).json()).url);
    assert.equal(url.host, host); assert.equal(url.searchParams.get("redirect_uri"), `${base}/api/auth/callback/${provider}`);
  }
  const [h, b, sig] = appleSecret().split("."), claims = JSON.parse(Buffer.from(b, "base64url").toString());
  assert(verify("sha256", Buffer.from(`${h}.${b}`), { key: pair.publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url")));
  assert.equal(claims.sub, "app.mentora.fixture"); assert(claims.exp - claims.iat < 15777000);
  const back0 = await getAuth().handler(new Request(base + "/api/auth/callback/apple", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: "https://appleid.apple.com", "sec-fetch-site": "cross-site", "sec-fetch-mode": "navigate" }, body: "state=abc&code=x" }));
  assert.equal(back0.status, 302); assert.match(back0.headers.get("location")!, /\/api\/auth\/callback\/apple\?/);
  const good = process.env.APPLE_PRIVATE_KEY; process.env.APPLE_PRIVATE_KEY = "abîmée"; assert.equal(socialLogins().apple, false); process.env.APPLE_PRIVATE_KEY = good;
  let r: Response;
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
  await query('UPDATE "user" SET "emailVerified"=1 WHERE id=$1', [claimed.user.id]);
  assert.match((await discord({ id: "555555555555555555", email: "attacker@example.invalid", verified: true })).headers.get("location")!, /error=email_not_found/);
  // Même route de retour, triée par l'état
  const { GET } = await import("../app/api/discord-account/callback/route"); const { NextRequest } = await import("next/server");
  const back = await GET(new NextRequest(discordRedirect + "?code=x&state=" + "a".repeat(32)));
  assert.match(back.headers.get("location")!, /\/api\/auth\/callback\/discord\?code=x&state=a{32}$/);
  console.log("PASS Google et Apple (départ, retour, secret), Discord (relié, nouveau, refus, compte repris), tri du retour, plus de code. Aucun envoi réel.");
} finally { globalThis.fetch = realFetch; (database() as DatabaseSync).close(); process.chdir(cwd); await rm(dir, { recursive: true, force: true }); }
