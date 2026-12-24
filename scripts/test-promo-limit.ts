import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { getMigrations } from "better-auth/db/migration";
if (process.env.DATABASE_URL || process.env.VERCEL) throw Error("Isolated tests only");
const cwd = process.cwd(), dir = await mkdtemp(join(tmpdir(), "mentora-promo-limit-"));
process.chdir(dir);
process.env.MENTORA_BILLING_MODE = "test";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_fixture";
process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
try {
  const { getAuth } = await import("../lib/auth");
  const { query: raw, migrateProfiles } = await import("../lib/db");
  const { query } = await import("../lib/monetization/db");
  const { migrateMonetization } = await import("../lib/monetization/store");
  const { withMoneyMode, salesVersion } = await import("../lib/monetization/mode");
  const { rechargeOffers } = await import("../lib/monetization/catalog");
  const { quote } = await import("../lib/promotions/service");
  const { limitPromoAttempts, promoAttemptLimit, TooManyPromoCodes, UnknownPromoCode } = await import("../lib/promotions/attempts");
  const { POST: quotePOST } = await import("../app/api/promotions/route");
  const { POST: commercePOST } = await import("../app/api/admin/monetization/route");
  const auth = getAuth();
  await (await getMigrations(auth.options)).runMigrations();
  await migrateProfiles();
  await raw("CREATE TABLE IF NOT EXISTS moderators(user_id TEXT PRIMARY KEY,email TEXT)");
  await raw("CREATE TABLE IF NOT EXISTS profile_blocks(user_id TEXT)");
  await raw("CREATE TABLE IF NOT EXISTS member_activity(user_id TEXT PRIMARY KEY,last_active_at TEXT)");
  await raw("CREATE TABLE IF NOT EXISTS beta_preferences(user_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL)");
  const people: Record<string, { id: string; cookie: string }> = {};
  for (const [name, email] of [["owner", "thibault.cordiez@hotmail.com"], ["a", "a@example.test"], ["b", "b@example.test"], ["seller", "s@example.test"]]) {
    const r = await auth.api.signUpEmail({ body: { email, name, password: crypto.randomUUID() }, asResponse: true });
    people[name] = { id: (await r.json()).user.id, cookie: r.headers.getSetCookie().map((x) => x.split(";")[0]).join("; ") };
  }
  await raw("INSERT INTO moderators VALUES($1,$2)", [people.owner.id, "thibault.cordiez@hotmail.com"]);
  await migrateMonetization();
  await withMoneyMode("live", () => migrateMonetization());
  await migrateMonetization();
  const now = new Date().toISOString(), offer = rechargeOffers.find((p) => p.season === "launch")!.id;
  for (const [code, first] of [["BONCODE", null], ["EXPIRE1", "2020-01-01T00:00:00.000Z"]] as const)
    await query("INSERT INTO money_promo_codes(id,code,owner_id,members,expires_at,created_at,updated_at) VALUES($1,$2,$3,1,$4,$5,$5)", [crypto.randomUUID(), code, people.seller.id, first, now]);
  const attempt = (who: string, code: string) => limitPromoAttempts(people[who].id, () => quote(people[who].id, code, offer));
  const count = async (who: string) => Number((await query("SELECT COUNT(*) AS n FROM money_promo_attempts WHERE buyer_id=$1", [people[who].id]))[0].n);

  for (let i = 0; i < 15; i++) assert.equal((await attempt("a", "BONCODE")).code, "BONCODE");
  await assert.rejects(attempt("a", "EXPIRE1"), /expiré/);
  assert.equal(await count("a"), 0, "un code valide ou expiré ne compte pas");
  for (let i = 0; i < promoAttemptLimit; i++) await assert.rejects(attempt("a", `FAUX${i}`), UnknownPromoCode);
  await assert.rejects(attempt("a", "BONCODE"), (e: Error) => e instanceof TooManyPromoCodes && /60 minutes/.test(e.message));
  assert.equal(await count("a"), promoAttemptLimit, "insister ne rallonge pas l’attente");
  assert.equal((await attempt("b", "BONCODE")).code, "BONCODE", "les autres membres ne sont pas touchés");

  // 60 essais envoyés en même temps : jamais plus de 10 réponses « invalide ».
  let revealed = 0;
  await Promise.allSettled(Array.from({ length: 60 }, (_, i) => attempt("b", `RAFALE${i}`).catch((e) => { if (e instanceof UnknownPromoCode) revealed++; throw e; })));
  assert(revealed <= promoAttemptLimit, `${revealed} codes vérifiés`);
  await query("UPDATE money_promo_attempts SET created_at=$1", [new Date(Date.now() - 61 * 60000).toISOString()]);
  assert.equal((await attempt("a", "BONCODE")).code, "BONCODE", "débloqué après une heure");
  assert.equal(await count("b"), 0, "anciens essais effacés");

  const base = "http://localhost:3000";
  const post = (path: string, body: unknown) => new Request(base + path, { method: "POST", headers: { origin: base, cookie: people.owner.cookie, "content-type": "application/json" }, body: JSON.stringify(body) });
  const status: number[] = [];
  for (let i = 0; i <= promoAttemptLimit; i++) status.push((await quotePOST(post("/api/promotions", { code: `HTTP${i}`, offer }))).status);
  assert.deepEqual(status, [...Array(promoAttemptLimit).fill(400), 429]);
  const pay = await commercePOST(post("/api/admin/monetization", { action: "checkout", offer, key: crypto.randomUUID(), returnTo: "credits", acceptedTermsVersion: salesVersion(), promoCode: "BONCODE", promoRevision: 1, promoPaidCents: 899 }));
  assert.match((await pay.json()).error, /Trop de codes refusés/, "le paiement suit la même limite");
  console.log(`Limite des codes promo : OK (rafale de 60 → ${revealed} vérifiés)`);
} finally {
  process.chdir(cwd);
  await rm(dir, { recursive: true, force: true });
}
