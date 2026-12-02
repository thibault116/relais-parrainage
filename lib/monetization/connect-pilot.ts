import type Stripe from "stripe";
import { z } from "zod";
import { query, inTransaction } from "../db";
import { stripeBilling, appOrigin } from "./stripe";
import { withMoneyMode } from "./mode";
import { safeStripeFailure } from "./payout-diagnostics";
import { euroPayoutCountries } from "./bank-countries";

// REAL money, principal account only (checked by the route). Deliberately apart
// from the earnings ledger: no booking, commission or credit is ever touched.
// The whole pilot can never pay out more than this budget.
export const pilotBudgetCents = 500;
export const pilotMinimumCents = 100;
type Client = () => Stripe;
type Link = { owner_id: string; account_id: string | null; country: string; creation_key: string; created_at: string };
type Row = { id: string; owner_id: string; account_id: string; amount_cents: number; transfer_id: string | null; payout_id: string | null; attempt: number; status: string; error: string; created_at: string; attempt_at: string };
const liveClient: Client = () => withMoneyMode("live", stripeBilling);
const amountSchema = z.number().int().min(pilotMinimumCents).max(pilotBudgetCents);
const uuid = z.string().uuid();
const now = () => new Date().toISOString();
const old = (date: string) => Date.now() - Date.parse(date) > 23 * 3600000;
// A 4xx answer proves Stripe created nothing; timeouts, 409, 429 and 5xx do not.
const definitive = (e: unknown) => { const c = (e as { statusCode?: number }).statusCode; return !!c && c >= 400 && c < 500 && c !== 409 && c !== 429; };
const eur = (b: Stripe.Balance) => b.available.find(x => x.currency === "eur")?.amount || 0;
async function realBalance(s: Stripe, account?: string) {
  const b = account ? await s.balance.retrieve({}, { stripeAccount: account }) : await s.balance.retrieve();
  if (b.livemode !== true) throw Error("Stripe réel non configuré.");
  return b;
}
async function link(owner: string) { return (await query<Link>("SELECT * FROM stripe_pilot_accounts WHERE owner_id=$1", [owner]))[0]; }
async function linked(owner: string, s: Stripe) {
  const row = await link(owner);
  if (!row?.account_id) throw Error("Configure d’abord ton compte de retrait.");
  const account = await s.accounts.retrieve(row.account_id);
  if (account.id !== row.account_id || account.metadata?.mentora_connect_pilot !== "1" || account.metadata?.mentora_owner !== owner) throw Error("Compte Stripe incompatible.");
  return account;
}
async function find(owner: string, id: string) {
  const row = (await query<Row>("SELECT * FROM stripe_pilot_withdrawals WHERE id=$1 AND owner_id=$2", [uuid.parse(id), owner]))[0];
  if (!row) throw Error("Retrait introuvable.");
  return { ...row, amount_cents: Number(row.amount_cents), attempt: Number(row.attempt) };
}
async function remaining(q: typeof query) {
  const [r] = await q("SELECT COALESCE(SUM(amount_cents),0) AS used FROM stripe_pilot_withdrawals WHERE status<>'failed'");
  return Math.max(0, pilotBudgetCents - Number(r.used));
}

// Creates the account when needed, then opens Stripe's own hosted form.
export async function pilotOnboarding(owner: string, country: unknown, client: Client = liveClient) {
  const selected = z.string().refine(c => euroPayoutCountries.has(c), "Pays non pris en charge.").parse(country), s = client();
  await realBalance(s);
  await query("INSERT INTO stripe_pilot_accounts(owner_id,country,creation_key,created_at) VALUES($1,$2,$3,$4) ON CONFLICT(owner_id) DO NOTHING", [owner, selected, crypto.randomUUID(), now()]);
  const row = await link(owner);
  if (!row.account_id) {
    if (old(row.created_at)) throw Error("Création ancienne non confirmée : vérifie les comptes Connect dans Stripe avant de recommencer.");
    try {
      const account = await s.accounts.create({
        country: row.country, default_currency: "eur", business_type: "individual",
        controller: { fees: { payer: "application" }, losses: { payments: "application" }, requirement_collection: "stripe", stripe_dashboard: { type: "express" } },
        // Payouts only: no card_payments, hence no merchant questions.
        capabilities: { transfers: { requested: true } },
        business_profile: { url: appOrigin(), product_description: "Accompagnement entre membres sur Mentora" },
        settings: { payouts: { schedule: { interval: "manual" } } },
        metadata: { mentora_owner: owner, mentora_connect_pilot: "1" },
      }, { idempotencyKey: `mentora-pilot-account:${row.creation_key}` });
      await query("UPDATE stripe_pilot_accounts SET account_id=$1 WHERE owner_id=$2 AND account_id IS NULL", [account.id, owner]);
    } catch (e) {
      // Nothing was created: allow another try once Connect is enabled.
      if (definitive(e)) await query("DELETE FROM stripe_pilot_accounts WHERE owner_id=$1 AND creation_key=$2 AND account_id IS NULL", [owner, row.creation_key]);
      throw e;
    }
  }
  const account = await linked(owner, s), back = `${appOrigin()}/?mobile=payouts#profile`;
  const result = await s.accountLinks.create({ account: account.id, type: "account_onboarding", return_url: back, refresh_url: back, collection_options: { fields: "currently_due" } });
  const url = new URL(result.url);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".stripe.com")) throw Error("Lien Stripe inattendu.");
  return result.url;
}

async function record(row: Row, p: Stripe.Payout) {
  if (p.livemode !== true || p.amount !== row.amount_cents || p.currency !== "eur" || p.metadata?.mentora_pilot !== row.id || p.metadata?.attempt !== String(row.attempt)) throw Error("Réponse Stripe incompatible avec ce retrait.");
  const status = p.status === "paid" ? "paid" : ["failed", "canceled"].includes(p.status) ? "payout_failed" : "pending";
  await query("UPDATE stripe_pilot_withdrawals SET payout_id=$1,status=$2,error=$3 WHERE id=$4 AND attempt=$5", [p.id, status, p.failure_message || "", row.id, row.attempt]);
}
async function execute(owner: string, id: string, s: Stripe) {
  let row = await find(owner, id);
  if (["paid", "failed"].includes(row.status)) return row;
  const account = await linked(owner, s);
  if (account.id !== row.account_id || !account.payouts_enabled || account.capabilities?.transfers !== "active") throw Error("Stripe doit d’abord valider ton compte de retrait.");
  if (account.settings?.payouts?.schedule?.interval !== "manual") throw Error("Le calendrier de virement Stripe doit rester manuel.");
  await realBalance(s);
  if (row.payout_id) { await record(row, await s.payouts.retrieve(row.payout_id, {}, { stripeAccount: account.id })); return find(owner, id); }
  if (!row.transfer_id) {
    if (old(row.created_at)) throw Error("Ancien retrait non confirmé : vérifie dans Stripe avant toute reprise.");
    try {
      const t = await s.transfers.create({ amount: row.amount_cents, currency: "eur", destination: account.id, metadata: { mentora_pilot: row.id } }, { idempotencyKey: `mentora-pilot-transfer:${row.id}` });
      await query("UPDATE stripe_pilot_withdrawals SET transfer_id=$1,status='funded',error='' WHERE id=$2 AND transfer_id IS NULL", [t.id, row.id]);
    } catch (e) {
      await query("UPDATE stripe_pilot_withdrawals SET status=$1,error=$2 WHERE id=$3 AND transfer_id IS NULL", [definitive(e) && !row.error ? "failed" : "creating", safeStripeFailure(e).message, row.id]);
      return find(owner, id);
    }
    row = await find(owner, id);
  }
  // After an unclear answer, a later refusal does not prove the first call failed.
  const ambiguous = row.status === "sending";
  if (ambiguous && old(row.attempt_at)) throw Error("Virement ancien non confirmé : vérifie dans Stripe avant toute reprise.");
  if (row.status === "funded") {
    if (eur(await realBalance(s, account.id)) < row.amount_cents) {
      await query("UPDATE stripe_pilot_withdrawals SET error=$1 WHERE id=$2 AND status='funded'", ["Somme transférée, pas encore disponible pour le virement. Reprends plus tard.", row.id]);
      return find(owner, id);
    }
    await query("UPDATE stripe_pilot_withdrawals SET status='sending',attempt_at=$1,error='' WHERE id=$2 AND status='funded'", [now(), row.id]);
  }
  try {
    const p = await s.payouts.create({ amount: row.amount_cents, currency: "eur", method: "standard", metadata: { mentora_pilot: row.id, attempt: String(row.attempt) } }, { stripeAccount: account.id, idempotencyKey: `mentora-pilot-payout:${row.id}:${row.attempt}` });
    await record(row, p);
  } catch (e) {
    await query("UPDATE stripe_pilot_withdrawals SET status=$1,error=$2 WHERE id=$3 AND attempt=$4 AND payout_id IS NULL", [definitive(e) && !ambiguous ? "payout_failed" : "sending", safeStripeFailure(e).message, row.id, row.attempt]);
  }
  return find(owner, id);
}
// `key` is chosen once by the browser and is the withdrawal id: a double click
// or a network retry always lands on the same row and the same Stripe objects.
export async function pilotWithdraw(owner: string, key: unknown, cents: unknown, client: Client = liveClient) {
  const id = uuid.parse(key), amount = amountSchema.parse(cents), s = client(), account = await linked(owner, s);
  if (!account.payouts_enabled || account.capabilities?.transfers !== "active") throw Error("Stripe doit d’abord valider ton compte de retrait.");
  await inTransaction(async q => {
    // Row lock: concurrent requests cannot both spend the remaining budget.
    await q("UPDATE stripe_pilot_accounts SET country=country WHERE owner_id=$1", [owner]);
    const existing = (await q("SELECT owner_id,amount_cents FROM stripe_pilot_withdrawals WHERE id=$1", [id]))[0];
    if (existing) { if (existing.owner_id !== owner || Number(existing.amount_cents) !== amount) throw Error("Référence déjà utilisée."); return; }
    if (amount > await remaining(q)) throw Error("Montant supérieur au solde d’essai.");
    await q("INSERT INTO stripe_pilot_withdrawals(id,owner_id,account_id,amount_cents,status,created_at,attempt_at) VALUES($1,$2,$3,$4,'creating',$5,$5)", [id, owner, account.id, amount, now()]);
  });
  return execute(owner, id, s);
}
export async function pilotResume(owner: string, id: unknown, client: Client = liveClient) {
  const row = await find(owner, uuid.parse(id));
  if (row.status === "payout_failed") await query("UPDATE stripe_pilot_withdrawals SET attempt=attempt+1,payout_id=NULL,status='funded',error='' WHERE id=$1 AND attempt=$2 AND status='payout_failed'", [row.id, row.attempt]);
  return execute(owner, row.id, client());
}
export async function pilotOverview(owner: string, client: Client = liveClient) {
  const row = await link(owner);
  let platform: { availableCents: number; country: string } | null = null, account = null, error = "";
  try {
    const s = client();
    platform = { availableCents: eur(await realBalance(s)), country: "" };
    if (row?.account_id) {
      const a = await linked(owner, s), bank = a.external_accounts?.data.find(b => b.object === "bank_account") as Stripe.BankAccount | undefined;
      account = { ready: a.payouts_enabled && a.capabilities?.transfers === "active", submitted: a.details_submitted, due: a.requirements?.currently_due || [], last4: bank?.last4 || "" };
      const sent = await query<Row>("SELECT * FROM stripe_pilot_withdrawals WHERE owner_id=$1 AND payout_id IS NOT NULL AND status IN ('pending','paid') ORDER BY created_at DESC LIMIT 10", [owner]);
      for (const w of sent) await record({ ...w, amount_cents: Number(w.amount_cents), attempt: Number(w.attempt) }, await s.payouts.retrieve(w.payout_id!, {}, { stripeAccount: w.account_id }));
    }
    platform.country = (await s.accounts.retrieve(null)).country || "";
  } catch (e) { error = safeStripeFailure(e).message; }
  return { availableCents: await remaining(query), minimumCents: pilotMinimumCents, platform, account, error,
    withdrawals: await query("SELECT id,amount_cents,status,error,created_at FROM stripe_pilot_withdrawals WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 20", [owner]) };
}
