import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type Stripe from "stripe";
import { getAuth } from "../lib/auth";
import { getMigrations } from "better-auth/db/migration";
import { query as rawQuery, database, migrateProfiles } from "../lib/db";
import { query } from "../lib/monetization/db";
import { migrateMonetization, balance } from "../lib/monetization/store";
import { withMoneyMode, billingLive } from "../lib/monetization/mode";
import { promotionActor } from "../lib/promotions/access";
import * as promos from "../lib/promotions/service";
import {
  checkout,
  handleEvent,
  recordRefund,
} from "../lib/monetization/payments";
import { adminCreditOffer, rechargeOffers } from "../lib/monetization/catalog";
import { totals } from "../lib/ambassadors/service";
import {
  GET as adminGET,
  POST as adminPOST,
} from "../app/api/admin/promotions/route";
import { POST as quotePOST } from "../app/api/promotions/route";
import { POST as commercePOST } from "../app/api/admin/monetization/route";
if (
  process.env.DATABASE_URL ||
  process.env.VERCEL ||
  process.env.STRIPE_LIVE_SECRET_KEY
)
  throw Error("Isolated simulated tests only");
const cwd = process.cwd(),
  dir = await mkdtemp(join(tmpdir(), "mentora-promotions-"));
process.chdir(dir);
process.env.MENTORA_BILLING_MODE = "test";
process.env.MENTORA_MEMBER_COMMERCE_ENABLED = "true";
process.env.MENTORA_MEMBER_COMMERCE_AUTHORIZATION_REFERENCE = "fixture";
try {
  const auth = getAuth();
  await (await getMigrations(auth.options)).runMigrations();
  await migrateProfiles();
  await rawQuery(
    "CREATE TABLE moderators(user_id TEXT PRIMARY KEY,email TEXT)",
  );
  await rawQuery("CREATE TABLE profile_blocks(user_id TEXT PRIMARY KEY)");
  await rawQuery(
    "CREATE TABLE beta_preferences(user_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL)",
  );
  await rawQuery(
    "CREATE TABLE member_activity(user_id TEXT PRIMARY KEY,last_active_at TEXT)",
  );
  const members: Record<string, { id: string; cookie: string }> = {};
  for (const [name, email] of [
    ["owner", "thibault.cordiez@hotmail.com"],
    ["member", "member@example.test"],
    ["admin", "admin@example.test"],
    ["beginner", "beginner@example.test"],
  ]) {
    const r = await auth.api.signUpEmail({
      body: { email, name, password: "fixture-password-123456" },
      asResponse: true,
    });
    const d = await r.json();
    members[name] = {
      id: d.user.id,
      cookie: r.headers
        .getSetCookie()
        .map((x) => x.split(";")[0])
        .join("; "),
    };
    await rawQuery("INSERT INTO beta_preferences VALUES($1,1)", [d.user.id]);
    await rawQuery(
      "INSERT INTO profiles(id,user_id,discord,role,name,details,updated_at) VALUES($1,$1,$1,$2,$3,'{}',$4)",
      [
        d.user.id,
        name === "beginner" ? "beginner" : "mentor",
        name,
        new Date().toISOString(),
      ],
    );
    if (["owner", "admin"].includes(name))
      await rawQuery("INSERT INTO moderators VALUES($1,$2)", [
        d.user.id,
        email,
      ]);
  }
  const owner = members.owner.id,
    beneficiary = members.member.id,
    base = "http://localhost:3000";
  const req = (name: string | undefined, body?: unknown) =>
    new Request(base + "/api/admin/promotions", {
      method: body ? "POST" : "GET",
      headers: {
        origin: base,
        ...(name ? { cookie: members[name].cookie } : {}),
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  await rawQuery(
    "CREATE TABLE legal_checkout_acceptances(order_id TEXT PRIMARY KEY,owner_id TEXT,version TEXT,offer TEXT,amount_cents INTEGER,credits INTEGER,period TEXT,accepted_at TEXT)",
  );
  await migrateMonetization();
  await withMoneyMode("live", () => migrateMonetization());
  await migrateMonetization();
  assert.equal(
    (
      await rawQuery(
        "SELECT user_id FROM private_feature_owners WHERE feature='promoAffiliations'",
      )
    )[0].user_id,
    owner,
  );
  for (const name of [undefined, "member", "admin", "beginner"]) {
    assert.equal(
      await promotionActor(name ? members[name].id : undefined),
      false,
    );
    assert.equal((await adminGET(req(name))).status, 403);
    assert.equal((await adminPOST(req(name, { action: "save" }))).status, 403);
    assert.equal(
      (await quotePOST(req(name, { code: "PROMO", offer: "x" }))).status,
      403,
    );
    if (name)
      assert.equal(
        (
          await commercePOST(
            req(name, { action: "checkout", promoCode: "PROMO" }),
          )
        ).status,
        403,
      );
  }
  assert(await promotionActor(owner));
  await rawQuery(
    "UPDATE private_feature_owners SET enabled=0 WHERE feature='promoAffiliations'",
  );
  assert(!(await promotionActor(owner)));
  await rawQuery(
    "UPDATE private_feature_owners SET enabled=1 WHERE feature='promoAffiliations'",
  );
  await rawQuery("UPDATE beta_preferences SET enabled=0 WHERE user_id=$1", [
    owner,
  ]);
  assert(!(await promotionActor(owner)));
  await rawQuery("UPDATE beta_preferences SET enabled=1 WHERE user_id=$1", [
    owner,
  ]);
  await rawQuery("DELETE FROM moderators WHERE user_id=$1", [owner]);
  assert(!(await promotionActor(owner)));
  await rawQuery("INSERT INTO moderators VALUES($1,$2)", [
    owner,
    "thibault.cordiez@hotmail.com",
  ]);
  assert.equal(promos.percent(999, 1000), 100);
  assert.equal(promos.percent(899, 500), 45);
  assert.throws(() => promos.percent(1.2, 500));
  const offer = rechargeOffers.find((p) => p.season === "black-friday")!;
  let count = 0,
    failAfterCreate = false;
  const coupons = new Map<string, any>(),
    sessions = new Map<string, any>(),
    intents = new Map<string, any>(),
    keys = new Map<string, any>();
  const webhookUpdates: any[] = [];
  const fake = {
    webhookEndpoints: {
      list: async () => ({
        data: [
          {
            id: "we_mentora",
            livemode: billingLive(),
            status: "enabled",
            url: "https://www.mentora-resell.app/api/stripe/webhook",
            enabled_events: ["invoice.paid"],
          },
          {
            id: "we_foreign",
            livemode: billingLive(),
            status: "enabled",
            url: "https://foreign.example/webhook",
            enabled_events: [],
          },
        ],
      }),
      update: async (id: string, d: any) => {
        assert.equal(id, "we_mentora");
        assert.ok(d.enabled_events.includes("invoice.paid"));
        assert.ok(d.enabled_events.includes("charge.dispute.closed"));
        assert.ok(d.enabled_events.includes("checkout.session.expired"));
        webhookUpdates.push({ id, ...d });
        return d;
      },
    },
    customers: {
      create: async () => ({
        id: "cus_" + (billingLive() ? "live" : "test") + ++count,
        livemode: billingLive(),
      }),
    },
    coupons: {
      create: async (d: any, o: any) => {
        if (keys.has(o.idempotencyKey)) return keys.get(o.idempotencyKey);
        const c = { ...d, id: "coupon_" + ++count, livemode: billingLive() };
        coupons.set(c.id, c);
        keys.set(o.idempotencyKey, c);
        return c;
      },
    },
    checkout: {
      sessions: {
        create: async (d: any, o: any) => {
          let s = keys.get(o.idempotencyKey);
          if (!s) {
            const amount = d.line_items[0].price_data.unit_amount,
              discount = d.discounts?.[0]?.coupon
                ? coupons.get(d.discounts[0].coupon).amount_off
                : 0;
            s = {
              ...d,
              id: "cs_" + ++count,
              url: "https://checkout.stripe.com/c/pay/fixture-" + count,
              livemode: billingLive(),
              status: "open",
              payment_status: "unpaid",
              currency: "eur",
              amount_subtotal: amount,
              amount_total: amount - discount,
              total_details: {
                amount_discount: discount,
                amount_tax: 0,
                amount_shipping: 0,
              },
              invoice: null,
            };
            sessions.set(s.id, s);
            keys.set(o.idempotencyKey, s);
          }
          if (failAfterCreate) {
            failAfterCreate = false;
            throw Error("simulated timeout after Stripe session creation");
          }
          return s;
        },
        retrieve: async (id: string) => {
          const s = sessions.get(id);
          if (!s) throw Error("Session absent");
          return s;
        },
        list: async (d: any) => ({
          data: [...sessions.values()].filter((s) => s.customer === d.customer),
          has_more: false,
        }),
      },
    },
    paymentIntents: {
      retrieve: async (id: string) => {
        const pi = intents.get(id);
        if (!pi) throw Error("Intent absent");
        return pi;
      },
    },
    disputes: {
      list: async () => ({ data: [] }),
      retrieve: async (id: string) => ({
        id,
        livemode: billingLive(),
        payment_intent: [...intents.keys()].at(-1),
        status: "lost",
      }),
    },
  };
  const provider = () => fake as unknown as Stripe;
  const pay = async (s: any) => {
    s.status = "complete";
    s.payment_status = "paid";
    s.payment_intent = "pi_" + s.id;
    intents.set(s.payment_intent, {
      id: s.payment_intent,
      livemode: s.livemode,
      latest_charge: { id: "ch_" + s.id, amount_refunded: 0, disputed: false },
    });
    await handleEvent(
      {
        id: "evt_" + crypto.randomUUID(),
        type: "checkout.session.completed",
        livemode: s.livemode,
        created: Math.floor(Date.now() / 1000),
        data: { object: { id: s.id } },
      } as Stripe.Event,
      provider,
    );
  };
  const input = {
    code: "MENTORA10",
    ownerId: beneficiary,
    discountBps: 1000,
    commissionBps: 500,
    allowCampaign: true,
  };
  const id = await promos.saveCode(owner, input);
  assert(await promos.quote(owner, " mentora10 ", offer.id));
  await assert.rejects(
    () => promos.saveCode(owner, { ...input, code: "mentora10" }),
    /déjà/,
  );
  await assert.rejects(
    () => promos.quote(members.admin.id, "MENTORA10", offer.id),
    /invalide/,
  );
  await promos.saveCode(owner, { ...input, code: "OWNCODE", ownerId: owner });
  assert.equal((await promos.quote(owner, "OWNCODE", offer.id)).ownerId, owner);
  const selfQuote = await promos.quote(owner, "OWNCODE", adminCreditOffer.id);
  assert.deepEqual(
    [
      selfQuote.grossCents,
      selfQuote.paidCents,
      selfQuote.credits,
      selfQuote.commissionCents,
    ],
    [100, 90, 10000, 5],
  );
  for (const other of [members.member.id, members.admin.id])
    await assert.rejects(
      () =>
        checkout(
          other,
          adminCreditOffer.id,
          crypto.randomUUID(),
          "credits",
          undefined,
          provider,
          undefined,
          "OWNCODE",
        ),
      /Accès/,
    );
  await promos.saveCode(owner, {
    ...input,
    code: "EXPIRED",
    expiresAt: "2020-01-01T00:00:00Z",
  });
  await assert.rejects(
    () => promos.quote(owner, "EXPIRED", offer.id),
    /expiré/,
  );
  await promos.saveCode(owner, {
    ...input,
    code: "NO-STACK",
    allowCampaign: false,
  });
  await assert.rejects(
    () => promos.quote(owner, "NO-STACK", offer.id),
    /cumule/,
  );
  const q = await promos.quote(owner, "MENTORA10", offer.id);
  assert.deepEqual(
    [q.grossCents, q.discountCents, q.paidCents, q.credits, q.commissionCents],
    [999, 100, 899, 800, 45],
  );
  for (const expected of [
    { revision: q.revision + 1, paidCents: q.paidCents },
    { revision: q.revision, paidCents: q.paidCents - 1 },
  ])
    await assert.rejects(
      () =>
        checkout(
          owner,
          offer.id,
          crypto.randomUUID(),
          "credits",
          undefined,
          provider,
          undefined,
          "MENTORA10",
          expected,
        ),
      /prix a changé/,
    );
  await promos.saveCode(owner, { ...input, code: "LIMITONE", maxUses: 1 });
  const racing = await Promise.allSettled([
    checkout(
      owner,
      offer.id,
      crypto.randomUUID(),
      "credits",
      undefined,
      provider,
      undefined,
      "LIMITONE",
    ),
    checkout(
      owner,
      offer.id,
      crypto.randomUUID(),
      "credits",
      undefined,
      provider,
      undefined,
      "LIMITONE",
    ),
  ]);
  assert.equal(racing.filter((r) => r.status === "fulfilled").length, 1);
  const limited = [...sessions.values()].at(-1)!;
  limited.status = "expired";
  await handleEvent(
    {
      id: "evt_expired",
      type: "checkout.session.expired",
      livemode: false,
      created: Math.floor(Date.now() / 1000),
      data: { object: { id: limited.id } },
    } as Stripe.Event,
    provider,
  );
  await promos.quote(owner, "LIMITONE", offer.id);
  await promos.saveCode(owner, {
    ...input,
    code: "FIRSTONE",
    firstPurchase: true,
  });
  const firstKey = crypto.randomUUID();
  await checkout(
    owner,
    offer.id,
    firstKey,
    "credits",
    undefined,
    provider,
    undefined,
    "FIRSTONE",
  );
  await assert.rejects(
    () =>
      checkout(
        owner,
        offer.id,
        crypto.randomUUID(),
        "credits",
        undefined,
        provider,
      ),
    /premier paiement/,
  );
  const first = [...sessions.values()].at(-1)!;
  assert.equal(await balance(query, owner), 0);
  await pay(first);
  assert.equal(await balance(query, owner), 800);
  assert.equal(
    (await query("SELECT * FROM money_promo_commissions")).length,
    1,
  );
  await handleEvent(
    {
      id: "evt_duplicate",
      type: "checkout.session.async_payment_succeeded",
      livemode: false,
      created: Math.floor(Date.now() / 1000),
      data: { object: { id: first.id } },
    } as Stripe.Event,
    provider,
  );
  assert.equal(await balance(query, owner), 800);
  assert.equal(
    (await query("SELECT * FROM money_promo_commissions")).length,
    1,
  );
  await assert.rejects(
    () => promos.quote(owner, "FIRSTONE", offer.id),
    /premier achat/,
  );
  let [commission] = await query(
    "SELECT p.*,c.available_at FROM money_promo_commissions p JOIN money_ambassador_commissions c ON c.payment_id=p.payment_id WHERE p.payment_id=$1",
    [first.id],
  );
  await assert.rejects(
    () =>
      promos.manualCommission(
        owner,
        first.id,
        "validate",
        Number(commission.revision),
        "",
        provider,
      ),
    /éligible/,
  );
  await recordRefund(first.payment_intent, 100);
  assert.equal(
    (
      await query(
        "SELECT net_cents FROM money_ambassador_commissions WHERE payment_id=$1",
        [first.id],
      )
    )[0].net_cents,
    40,
  );
  await recordRefund(first.payment_intent, 50);
  assert.equal(
    (
      await query(
        "SELECT net_cents FROM money_ambassador_commissions WHERE payment_id=$1",
        [first.id],
      )
    )[0].net_cents,
    40,
  );
  await recordRefund(first.payment_intent, 899);
  assert.equal(await balance(query, owner), 0);
  await promos.saveHold(owner, 0, 1);
  failAfterCreate = true;
  const retryKey = crypto.randomUUID();
  await assert.rejects(
    () =>
      checkout(
        owner,
        offer.id,
        retryKey,
        "credits",
        undefined,
        provider,
        undefined,
        "MENTORA10",
      ),
    /timeout/,
  );
  const uncertain = [...sessions.values()].at(-1)!;
  assert(
    (
      await query("SELECT * FROM money_orders WHERE id=$1", [
        owner + ":" + retryKey,
      ])
    ).length,
  );
  await pay(uncertain);
  assert.equal(
    await balance(query, owner),
    800,
    "Webhook recovers order after an uncertain network response",
  );
  const restored = await checkout(
    owner,
    offer.id,
    retryKey,
    "credits",
    undefined,
    provider,
    undefined,
    "MENTORA10",
  );
  assert.equal(restored, uncertain.url);
  assert.equal(
    (await query("SELECT * FROM money_promo_commissions")).length,
    2,
  );
  [commission] = await query(
    "SELECT * FROM money_promo_commissions WHERE payment_id=$1",
    [uncertain.id],
  );
  await promos.manualCommission(
    owner,
    uncertain.id,
    "validate",
    Number(commission.revision),
    "",
    provider,
  );
  assert.equal((await totals(beneficiary)).available, 45);
  [commission] = await query(
    "SELECT * FROM money_promo_commissions WHERE payment_id=$1",
    [uncertain.id],
  );
  await promos.manualCommission(
    owner,
    uncertain.id,
    "paid",
    Number(commission.revision),
    "VIR-LOCAL-001",
    provider,
  );
  assert.equal((await totals(beneficiary)).available, 0);
  assert.equal((await totals(beneficiary)).withdrawn, 45);
  await assert.rejects(() =>
    promos.manualCommission(
      owner,
      uncertain.id,
      "paid",
      Number(commission.revision),
      "DUPLICATE",
      provider,
    ),
  );
  await recordRefund(uncertain.payment_intent, 899);
  assert.equal(
    (await totals(beneficiary)).available,
    -45,
    "Paid refunds remain a recoverable debit",
  );
  assert.equal(
    (
      await query(
        "SELECT paid_cents FROM money_promo_commissions WHERE payment_id=$1",
        [uncertain.id],
      )
    )[0].paid_cents,
    45,
  );
  await checkout(
    owner,
    offer.id,
    crypto.randomUUID(),
    "credits",
    undefined,
    provider,
  );
  const plain = [...sessions.values()].at(-1)!;
  assert(!plain.discounts);
  await pay(plain);
  assert.equal(
    (await query("SELECT * FROM money_promo_commissions")).length,
    2,
    "Plain checkout must not create commissions",
  );
  assert.equal(await balance(query, owner), 800);

  await checkout(
    owner,
    offer.id,
    crypto.randomUUID(),
    "credits",
    undefined,
    provider,
    undefined,
    "MENTORA10",
  );
  const failed = [...sessions.values()].at(-1)!;
  await handleEvent(
    {
      id: "evt_failed",
      type: "checkout.session.async_payment_failed",
      livemode: false,
      created: Math.floor(Date.now() / 1000),
      data: { object: { id: failed.id } },
    } as Stripe.Event,
    provider,
  );
  assert.equal(
    (await query("SELECT COUNT(*) AS n FROM money_promo_commissions"))[0].n,
    2,
  );
  await checkout(
    owner,
    offer.id,
    crypto.randomUUID(),
    "credits",
    undefined,
    provider,
    undefined,
    "MENTORA10",
  );
  const canceled = [...sessions.values()].at(-1)!;
  await pay(canceled);
  let [cancelState] = await query(
    "SELECT * FROM money_promo_commissions WHERE payment_id=$1",
    [canceled.id],
  );
  await query(
    "UPDATE money_ambassador_commissions SET fraud_hold=0 WHERE payment_id=$1",
    [canceled.id],
  );
  assert.equal(
    (await totals(beneficiary)).available,
    -45,
    "Clearing a legacy hold cannot bypass pending validation",
  );
  await promos.manualCommission(
    owner,
    canceled.id,
    "cancel",
    Number(cancelState.revision),
    "",
    provider,
  );
  await recordRefund(canceled.payment_intent, 0);
  assert.equal(
    (
      await query(
        "SELECT net_cents FROM money_ambassador_commissions WHERE payment_id=$1",
        [canceled.id],
      )
    )[0].net_cents,
    0,
    "Cancellation cannot be undone by a refund replay",
  );
  await checkout(
    owner,
    offer.id,
    crypto.randomUUID(),
    "credits",
    undefined,
    provider,
    undefined,
    "MENTORA10",
  );
  const malformed = [...sessions.values()].at(-1)!;
  malformed.amount_total--;
  await assert.rejects(() => pay(malformed), /remise/);
  assert(
    !(await query("SELECT id FROM money_payments WHERE id=$1", [malformed.id]))
      .length,
    "A tampered amount cannot grant credits",
  );
  const report = await promos.dashboard(owner);
  assert(report.transactions.some((t) => t.recoveryCents === 45));
  await assert.rejects(() => promos.saveCode(members.admin.id, input), /Accès/);

  const cfg = await promos.dashboard(owner);
  const c = cfg.codes.find((c) => c.id === id)!;
  await promos.setCodeStatus(owner, id, "inactive", Number(c.revision));
  await assert.rejects(
    () => promos.quote(owner, "MENTORA10", offer.id),
    /désactivé/,
  );
  await assert.rejects(
    () => promos.saveCode(owner, { ...input, id, revision: 1 }),
    /changé/,
  );
  await withMoneyMode("live", async () => {
    assert.equal((await query("SELECT * FROM money_promo_codes")).length, 0);
    await promos.saveCode(owner, input);
    await checkout(
      owner,
      offer.id,
      crypto.randomUUID(),
      "credits",
      undefined,
      provider,
      undefined,
      "MENTORA10",
    );
    const live = [...sessions.values()].at(-1)!;
    assert(live.livemode);
    await pay(live);
    assert.equal(await balance(query, owner), 800);
    assert.equal(
      (await query("SELECT COUNT(*) AS n FROM money_promo_commissions"))[0].n,
      1,
    );
  });
  await withMoneyMode("live", async () => {
    const buyer = members.beginner.id, commissions = (await query("SELECT * FROM money_ambassador_commissions")).length;
    await rawQuery("UPDATE private_feature_owners SET enabled=1");
    await assert.rejects(() => promos.quote(buyer, "MENTORA10", offer.id), /invalide/);
    assert(!(await promos.memberCodesOpen()));
    await promos.saveCode(owner, { code: "BONUS10", ownerId: owner, discountBps: 0, commissionBps: 0, bonusBps: 1000, members: true, allowCampaign: true });
    assert(await promos.memberCodesOpen());
    await assert.rejects(() => promos.quote(buyer, "BONUS10", adminCreditOffer.id), /éligible/);
    for (const pack of rechargeOffers.filter((p) => p.season === "black-friday")) {
      const b = await promos.quote(buyer, "bonus10", pack.id);
      assert.deepEqual([b.paidCents, b.discountCents, b.credits, b.commissionCents], [pack.cents, 0, pack.credits * 1.1 | 0, 0]);
    }
    const updates = webhookUpdates.length;
    for (const total of [880, 1760]) {
      await checkout(buyer, offer.id, crypto.randomUUID(), "credits", undefined, provider, undefined, "BONUS10");
      const s = [...sessions.values()].at(-1)!;
      assert(!s.discounts && s.amount_total === 999);
      await pay(s);
      await pay(s);
      assert.equal(await balance(query, buyer), total, "Bonus credited once per purchase, reusable without limit");
    }
    assert.equal(webhookUpdates.length, updates, "Members never change Stripe webhooks");
    assert.equal((await query("SELECT * FROM money_ambassador_commissions")).length, commissions);
    const last = [...sessions.values()].at(-1)!;
    await recordRefund(last.payment_intent, 999);
    assert.equal(await balance(query, buyer), 880, "A refund also takes back the bonus");
  });
  const selfUrl = await checkout(
    owner,
    adminCreditOffer.id,
    crypto.randomUUID(),
    "credits",
    undefined,
    provider,
    undefined,
    "OWNCODE",
    { revision: selfQuote.revision, paidCents: selfQuote.paidCents },
  );
  const selfSession = [...sessions.values()].find((s) => s.url === selfUrl)!;
  const selfBefore = await balance(query, owner);
  await pay(selfSession);
  assert.equal(await balance(query, owner), selfBefore + 10000);
  await pay(selfSession);
  assert.equal(await balance(query, owner), selfBefore + 10000);
  assert.ok(
    webhookUpdates.length > 0,
    "Private checkout configures the existing Mentora webhook without touching foreign endpoints",
  );
  console.log(
    "PASS: principal ID+role+beta/kill-switch access, API denial for members/admins, per-code rates/limits/expiry/first-purchase, concurrency, exact Stripe discounts/credits, post-discount commission rounding, duplicate webhooks, uncertain-session recovery, manual hold/validation/payment, refunds and recovery balances, plain-store regression, test/live isolation. All Stripe calls simulated; no real purchase or transfer.",
  );
} finally {
  const db = database();
  if ("close" in db) (db as any).close();
  process.chdir(cwd);
  await rm(dir, { recursive: true, force: true });
}
