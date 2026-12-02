import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { query, database } from "../lib/db";
import { migrateConnect } from "../lib/monetization/connect-schema";
import { getAuth } from "../lib/auth";
import { getMigrations } from "better-auth/db/migration";
import { pilotOnboarding, pilotOverview, pilotResume, pilotWithdraw } from "../lib/monetization/connect-pilot";
import { GET, POST } from "../app/api/admin/monetization/connect-pilot/route";
if (process.env.DATABASE_URL || process.env.VERCEL) throw Error("Tests locaux isolés uniquement.");
const cwd = process.cwd(), dir = await mkdtemp(join(tmpdir(), "mentora-pilot-")); process.chdir(dir);
try {
  await (await getMigrations(getAuth().options)).runMigrations();
  await migrateConnect();
  const url = "http://localhost:3000/api/admin/monetization/connect-pilot";
  assert.equal((await GET(new Request(url))).status, 403);
  assert.equal((await POST(new Request(url, { method: "POST", body: "{}" }))).status, 403);
  let live = true, ready = false, connected = 100000, created: any, transferError: any = null, payoutError: any = null, payoutStatus = "pending";
  const seen = new Map<string, any>(), payouts = new Map<string, any>(); let transfers = 0;
  const account = () => ({ ...created, id: "acct_1", payouts_enabled: ready, details_submitted: ready, capabilities: { transfers: ready ? "active" : "pending" }, requirements: { currently_due: [] }, external_accounts: { data: [] } });
  const s: any = {
    balance: { retrieve: async (_: any, o: any) => ({ livemode: live, available: [{ currency: "eur", amount: o ? connected : 100000 }] }) },
    accounts: { create: async (d: any) => { created = d; return account(); }, retrieve: async (id: any) => id ? account() : { country: "FR" } },
    accountLinks: { create: async () => ({ url: "https://connect.stripe.com/setup/x" }) },
    transfers: { create: async (_: any, o: any) => { if (transferError) throw transferError; if (!seen.has(o.idempotencyKey)) seen.set(o.idempotencyKey, { id: `tr_${++transfers}` }); return seen.get(o.idempotencyKey); } },
    payouts: {
      create: async (d: any, o: any) => { if (payoutError) throw payoutError; if (!seen.has(o.idempotencyKey)) { const p = { ...d, id: `po_${payouts.size + 1}`, livemode: true, status: "pending" }; seen.set(o.idempotencyKey, p); payouts.set(p.id, p); } return seen.get(o.idempotencyKey); },
      retrieve: async (id: string) => ({ ...payouts.get(id), status: payoutStatus }),
    },
  };
  const c = () => s, k = () => crypto.randomUUID();
  live = false; await assert.rejects(() => pilotOnboarding("o", "FR", c)); live = true;
  await assert.rejects(() => pilotOnboarding("o", "US", c));
  await pilotOnboarding("o", "FR", c); await pilotOnboarding("o", "FR", c);
  assert.deepEqual(created.capabilities, { transfers: { requested: true } }); assert.equal(created.business_type, "individual");
  await assert.rejects(() => pilotWithdraw("o", k(), 100, c)); ready = true;
  for (const bad of [0, 99, 501, 1.5, -100, "100"]) await assert.rejects(() => pilotWithdraw("o", k(), bad, c));
  // Double click: one transfer, one payout.
  const first = k(); await pilotWithdraw("o", first, 200, c); await pilotWithdraw("o", first, 200, c);
  assert.equal(transfers, 1); assert.equal(payouts.size, 1);
  await assert.rejects(() => pilotWithdraw("o", first, 100, c)); await assert.rejects(() => pilotWithdraw("other", first, 200, c));
  assert.equal((await pilotOverview("o", c)).availableCents, 300);
  await assert.rejects(() => pilotWithdraw("o", k(), 400, c));
  // Definitive refusal frees the budget; an unclear answer keeps it reserved.
  transferError = { statusCode: 400, message: "Insufficient funds" }; assert.equal((await pilotWithdraw("o", k(), 100, c)).status, "failed");
  assert.equal((await pilotOverview("o", c)).availableCents, 300);
  transferError = { message: "timeout" }; const unclear = k(); assert.equal((await pilotWithdraw("o", unclear, 100, c)).status, "creating");
  transferError = { statusCode: 401, message: "no" }; assert.equal((await pilotResume("o", unclear, c)).status, "creating");
  assert.equal((await pilotOverview("o", c)).availableCents, 200); transferError = null;
  // Funds not settled yet, then bank refusal, then retry without a second transfer.
  connected = 0; assert.equal((await pilotResume("o", unclear, c)).status, "funded"); connected = 100000;
  payoutError = { statusCode: 400, message: "bank" }; assert.equal((await pilotResume("o", unclear, c)).status, "payout_failed"); payoutError = null;
  const before = transfers; assert.equal((await pilotResume("o", unclear, c)).status, "pending"); assert.equal(transfers, before); assert.equal(payouts.size, 2);
  payoutStatus = "paid"; await pilotOverview("o", c); assert.equal((await pilotOverview("o", c)).withdrawals.filter(w => w.status === "paid").length, 2);
  await query("UPDATE stripe_pilot_withdrawals SET status='creating',transfer_id=NULL,payout_id=NULL,created_at='2020-01-01T00:00:00Z' WHERE id=$1", [unclear]);
  await assert.rejects(() => pilotResume("o", unclear, c));
  console.log("PASS: live pilot access, payouts-only account, budget, idempotence, refusals, retries, stale attempts.");
} finally { const db = database(); if ("close" in db) (db as any).close(); process.chdir(cwd); await rm(dir, { recursive: true, force: true }); }
