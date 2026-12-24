import { UnknownPromoCode } from "./attempts";
import { z } from "zod";
import type Stripe from "stripe";
import { query } from "../monetization/db";
import { lock, moneyTransaction } from "../monetization/store";
import {
  checkoutOffer,
  isSubscriptionOffer,
  rechargeOffers,
  adminCreditOffer,
} from "../monetization/catalog";
import { billingLive, moneyMode } from "../monetization/mode";
import { stripeBilling } from "../monetization/stripe";
import { requirePromotionActor, promotionActor } from "./access";
export const promoName = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9][A-Z0-9_-]{2,31}$/,
    "Utilise 3 à 32 lettres, chiffres, tirets ou underscores.",
  );
const rate = z.number().int().min(0).max(10000);
export const codeInput = z
  .object({
    id: z.uuid().optional(),
    revision: z.number().int().positive().optional(),
    code: promoName,
    ownerId: z.string().min(1).max(200),
    discountBps: rate.default(1000),
    commissionBps: rate.default(500),
    bonusBps: rate.default(0),
    members: z.boolean().default(false),
    expiresAt: z.iso.datetime().nullable().default(null),
    maxUses: z.number().int().min(1).max(1000000).nullable().default(null),
    firstPurchase: z.boolean().default(false),
    allowCampaign: z.boolean().default(false),
    status: z.enum(["active", "inactive"]).default("active"),
  })
  .strict();
export function percent(cents: number, bps: number) {
  if (!Number.isSafeInteger(cents) || cents < 0 || !rate.safeParse(bps).success)
    throw Error("Montant invalide.");
  return Number((BigInt(cents) * BigInt(bps) + 5000n) / 10000n);
}
export async function audit(
  q: typeof query,
  actor: string,
  action: string,
  subject: string,
  details: unknown,
) {
  await q(
    "INSERT INTO money_promo_audit(id,actor_id,action,subject_id,details,created_at) VALUES($1,$2,$3,$4,$5,$6)",
    [
      crypto.randomUUID(),
      actor,
      action,
      subject,
      JSON.stringify(details),
      new Date().toISOString(),
    ],
  );
}
export async function saveCode(actor: string, input: unknown) {
  await requirePromotionActor(actor);
  const d = codeInput.parse(input);
  return moneyTransaction(async (q) => {
    await lock(q, "promotion-catalog");
    if (!(await q('SELECT id FROM "user" WHERE id=$1', [d.ownerId])).length)
      throw Error("Membre introuvable.");
    if (
      (
        await q("SELECT user_id FROM profile_blocks WHERE user_id=$1", [
          d.ownerId,
        ])
      ).length
    )
      throw Error("Ce membre est suspendu.");
    const id = d.id || crypto.randomUUID(),
      [old] = await q("SELECT * FROM money_promo_codes WHERE id=$1", [id]);
    if (d.id && (!old || old.status === "deleted"))
      throw Error("Code introuvable.");
    if (old && Number(old.revision) !== d.revision)
      throw Error("Le code a changé. Actualise avant de réessayer.");
    const [reserved] = await q(
      "SELECT code_id FROM money_promo_names WHERE code=$1",
      [d.code],
    );
    if (reserved && reserved.code_id !== id)
      throw Error("Ce code est déjà utilisé.");
    if (
      (
        await q("SELECT code FROM money_ambassador_codes WHERE code=$1", [
          d.code,
        ])
      ).length
    )
      throw Error("Ce code appartient déjà au programme existant.");
    const now = new Date().toISOString();
    await q(
      "INSERT INTO money_promo_names(code,code_id) VALUES($1,$2) ON CONFLICT(code) DO NOTHING",
      [d.code, id],
    );
    if (!old)
      await q(
        "INSERT INTO money_promo_codes(id,code,owner_id,discount_bps,commission_bps,expires_at,max_uses,first_purchase,allow_campaign,status,created_at,updated_at,bonus_bps,members) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,$12,$13)",
        [
          id,
          d.code,
          d.ownerId,
          d.discountBps,
          d.commissionBps,
          d.expiresAt,
          d.maxUses,
          d.firstPurchase ? 1 : 0,
          d.allowCampaign ? 1 : 0,
          d.status,
          now,
          d.bonusBps,
          d.members ? 1 : 0,
        ],
      );
    else
      await q(
        "UPDATE money_promo_codes SET code=$2,owner_id=$3,discount_bps=$4,commission_bps=$5,expires_at=$6,max_uses=$7,first_purchase=$8,allow_campaign=$9,status=$10,updated_at=$11,bonus_bps=$12,members=$13,revision=revision+1 WHERE id=$1",
        [
          id,
          d.code,
          d.ownerId,
          d.discountBps,
          d.commissionBps,
          d.expiresAt,
          d.maxUses,
          d.firstPurchase ? 1 : 0,
          d.allowCampaign ? 1 : 0,
          d.status,
          now,
          d.bonusBps,
          d.members ? 1 : 0,
        ],
      );
    await audit(q, actor, old ? "code-modified" : "code-created", id, {
      before: old || null,
      after: d,
    });
    return id;
  });
}
export async function setCodeStatus(
  actor: string,
  id: string,
  status: "active" | "inactive" | "deleted",
  revision: number,
) {
  await requirePromotionActor(actor);
  return moneyTransaction(async (q) => {
    await lock(q, "promotion-catalog");
    const [old] = await q("SELECT * FROM money_promo_codes WHERE id=$1", [id]);
    if (!old || old.status === "deleted" || Number(old.revision) !== revision)
      throw Error("Le code a changé ou a été supprimé.");
    await q(
      "UPDATE money_promo_codes SET status=$2,revision=revision+1,updated_at=$3 WHERE id=$1",
      [id, status, new Date().toISOString()],
    );
    await audit(q, actor, "code-" + status, id, { before: old.status });
  });
}
export async function memberCodesOpen() {
  return !!(await query("SELECT id FROM money_promo_codes WHERE members=1 AND status='active' LIMIT 1")).length;
}
export async function quote(
  buyer: string,
  raw: string,
  offerId: string,
  q = query,
) {
  const insider = await promotionActor(buyer),
    name = promoName.parse(raw),
    item = checkoutOffer(offerId);
  if (
    !item ||
    isSubscriptionOffer(item) ||
    ((offerId !== adminCreditOffer.id || !insider) &&
      !rechargeOffers.some((p) => p.id === offerId))
  )
    throw Error("Ce pack n’est pas éligible aux codes promo.");
  const [c] = await q("SELECT * FROM money_promo_codes WHERE code=$1", [name]);
  if (!c || c.status !== "active" || (!insider && !c.members)) throw new UnknownPromoCode("Code invalide ou désactivé.");
  if (c.expires_at && Date.parse(String(c.expires_at)) <= Date.now())
    throw Error("Ce code a expiré.");
  if (
    rechargeOffers.find((p) => p.id === offerId)?.season === "black-friday" &&
    !c.allow_campaign
  )
    throw Error("Ce code ne se cumule pas avec l’offre Black Friday.");
  if (
    (c.owner_id === buyer ||
      (
        await q(
          'SELECT id FROM "user" WHERE id=$1 AND lower(email)=(SELECT lower(email) FROM "user" WHERE id=$2)',
          [buyer, String(c.owner_id)],
        )
      ).length) &&
    !insider
  )
    throw Error("Tu ne peux pas utiliser ton propre code.");
  if (
    (
      await q(
        "SELECT user_id FROM profile_blocks WHERE user_id=$1 OR user_id=$2",
        [buyer, String(c.owner_id)],
      )
    ).length
  )
    throw Error("Compte non éligible.");
  const [usage] = await q(
    "SELECT COUNT(*) AS n FROM money_promo_orders WHERE code_id=$1 AND status IN('reserved','pending','confirmed')",
    [String(c.id)],
  );
  if (c.max_uses !== null && Number(usage.n) >= Number(c.max_uses))
    throw Error("La limite d’utilisations de ce code est atteinte.");
  if (
    c.first_purchase &&
    (
      await q("SELECT id FROM money_payments WHERE owner_id=$1 LIMIT 1", [
        buyer,
      ])
    ).length
  )
    throw Error("Ce code est réservé au premier achat.");
  const [config] = await q(
    "SELECT hold_days FROM money_promo_config WHERE id='main'",
  );
  const discount = percent(item.cents, Number(c.discount_bps)),
    paid = item.cents - discount,
    bonus = percent(item.credits, Number(c.bonus_bps));
  if (paid < 50)
    throw Error("Le prix après remise doit atteindre 0,50 € minimum.");
  return {
    codeId: String(c.id),
    code: String(c.code),
    ownerId: String(c.owner_id),
    revision: Number(c.revision),
    discountBps: Number(c.discount_bps),
    commissionBps: Number(c.commission_bps),
    grossCents: item.cents,
    discountCents: discount,
    paidCents: paid,
    credits: item.credits + bonus,
    bonusCredits: bonus,
    commissionCents: percent(paid, Number(c.commission_bps)),
    holdDays: Number(config.hold_days),
    firstPurchase: !!c.first_purchase,
  };
}
export async function assertNoFirstReservation(
  q: typeof query,
  buyer: string,
  order: string,
) {
  if (
    (
      await q(
        "SELECT order_id FROM money_promo_orders WHERE buyer_id=$1 AND first_purchase=1 AND order_id<>$2 AND status IN('reserved','pending')",
        [buyer, order],
      )
    ).length
  )
    throw Error(
      "Termine ou annule ton premier paiement avant d’en ouvrir un autre.",
    );
}
export async function reserve(
  q: typeof query,
  buyer: string,
  order: string,
  raw: string,
  offer: string,
  provider: () => Stripe,
  expected?: { revision: number; paidCents: number },
) {
  await lock(q, "promotion-catalog");
  const d = await quote(buyer, raw, offer, q);
  if (
    expected &&
    (expected.revision !== d.revision || expected.paidCents !== d.paidCents)
  )
    throw Error("Le prix a changé. Applique à nouveau le code avant de payer.");
  if (d.firstPurchase) {
    const previous = await q(
      "SELECT o.session_id FROM money_orders o WHERE o.owner_id=$1 AND NOT EXISTS(SELECT 1 FROM money_payments p WHERE p.id=o.session_id) AND NOT EXISTS(SELECT 1 FROM money_promo_orders p WHERE p.order_id=o.id AND p.status IN('failed','expired'))",
      [buyer],
    );
    for (const row of previous) {
      const s = await provider().checkout.sessions.retrieve(
        String(row.session_id),
      );
      if (
        s.status === "open" ||
        (s.status === "complete" && s.payment_status !== "paid")
      )
        throw Error(
          "Un autre paiement est en cours. Termine-le ou annule-le avant ce premier achat.",
        );
    }
  }
  await q(
    "INSERT INTO money_promo_orders(order_id,code_id,buyer_id,owner_id,code,code_revision,discount_bps,commission_bps,gross_cents,discount_cents,paid_cents,credits,commission_cents,hold_days,first_purchase,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)",
    [
      order,
      d.codeId,
      buyer,
      d.ownerId,
      d.code,
      d.revision,
      d.discountBps,
      d.commissionBps,
      d.grossCents,
      d.discountCents,
      d.paidCents,
      d.credits,
      d.commissionCents,
      d.holdDays,
      d.firstPurchase ? 1 : 0,
      new Date().toISOString(),
    ],
  );
  const coupon = d.discountCents
    ? await provider().coupons.create(
        {
          duration: "once",
          amount_off: d.discountCents,
          currency: "eur",
          name: `Mentora · ${d.code}`,
          metadata: { mentora_order: order, mentora_promo: d.codeId },
        },
        {
          idempotencyKey: `mentora-${moneyMode()}-promo:${order}:${d.revision}`,
        },
      )
    : null;
  if (coupon && !!coupon.livemode !== billingLive())
    throw Error("Mode Stripe incompatible.");
  await q("UPDATE money_promo_orders SET coupon_id=$2 WHERE order_id=$1", [
    order,
    coupon?.id || null,
  ]);
  return { ...d, couponId: coupon?.id || null };
}
export async function validatedOrder(
  order: string,
  session: Stripe.Checkout.Session,
) {
  const [p] = await query(
    "SELECT * FROM money_promo_orders WHERE order_id=$1",
    [order],
  );
  if (!p) return null;
  const applied = session.discounts || [];
  const couponIds = applied.map((d) =>
    typeof d.coupon === "string" ? d.coupon : d.coupon?.id,
  );
  if (
    !!session.livemode !== billingLive() ||
    session.currency !== "eur" ||
    session.amount_total !== Number(p.paid_cents) ||
    session.amount_subtotal !== Number(p.gross_cents) ||
    Number(session.total_details?.amount_discount || 0) !==
      Number(p.discount_cents) ||
    session.total_details?.amount_tax ||
    session.total_details?.amount_shipping ||
    applied.length !== (p.coupon_id ? 1 : 0) ||
    (p.coupon_id && couponIds[0] !== p.coupon_id) ||
    applied.some((d) => !!d.promotion_code)
  )
    throw Error("Le paiement ne correspond pas à la remise enregistrée.");
  return p;
}
export async function recordPromoCommission(
  order: string,
  payment: string,
  intent: string,
  paidAt: number,
) {
  return moneyTransaction(async (q) => {
    const [p] = await q("SELECT * FROM money_promo_orders WHERE order_id=$1", [
      order,
    ]);
    if (!p) return;
    await lock(q, String(p.owner_id));
    const [actual] = await q(
      "SELECT amount,owner_id FROM money_payments WHERE id=$1 AND payment_intent=$2",
      [payment, intent],
    );
    if (
      !actual ||
      actual.owner_id !== p.buyer_id ||
      Number(actual.amount) !== Number(p.paid_cents)
    )
      throw Error("Paiement confirmé introuvable.");
    if (!Number(p.commission_cents)) {
      await q("UPDATE money_promo_orders SET status='confirmed' WHERE order_id=$1", [order]);
      return;
    }
    await q(
      "INSERT INTO money_ambassador_commissions(payment_id,payment_intent,owner_id,order_id,gross_cents,paid_cents,original_cents,net_cents,dispute,fraud_hold,available_at,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$7,'unverified',1,$8,$9) ON CONFLICT(payment_id) DO NOTHING",
      [
        payment,
        intent,
        String(p.owner_id),
        order,
        Number(p.gross_cents),
        Number(p.paid_cents),
        Number(p.commission_cents),
        new Date(paidAt * 1000 + Number(p.hold_days) * 86400000).toISOString(),
        new Date(paidAt * 1000).toISOString(),
      ],
    );
    const inserted = await q(
      "INSERT INTO money_promo_commissions(payment_id) VALUES($1) ON CONFLICT(payment_id) DO NOTHING RETURNING payment_id",
      [payment],
    );
    await q(
      "UPDATE money_promo_orders SET status='confirmed' WHERE order_id=$1",
      [order],
    );
    if (inserted.length)
      await audit(q, "stripe", "commission-created", payment, {
        order,
        paidCents: p.paid_cents,
        commissionCents: p.commission_cents,
      });
  });
}
export async function adjustPromoCommission(
  intent: string,
  refund?: number,
  dispute?: string,
) {
  return moneyTransaction(async (q) => {
    const [r] = await q(
      "SELECT c.*,p.status AS promo_status,o.commission_bps FROM money_ambassador_commissions c JOIN money_promo_commissions p ON p.payment_id=c.payment_id JOIN money_promo_orders o ON o.order_id=c.order_id WHERE c.payment_intent=$1",
      [intent],
    );
    if (!r) return;
    await lock(q, String(r.owner_id));
    const [c] = await q(
      "SELECT c.*,p.status AS promo_status,o.commission_bps FROM money_ambassador_commissions c JOIN money_promo_commissions p ON p.payment_id=c.payment_id JOIN money_promo_orders o ON o.order_id=c.order_id WHERE c.payment_intent=$1",
      [intent],
    );
    const refunded = Math.max(
        Number(c.refund_cents),
        Math.min(refund ?? Number(c.refund_cents), Number(c.paid_cents)),
      ),
      state = dispute ?? String(c.dispute),
      net =
        c.promo_status === "cancelled" || (state && state !== "won")
          ? 0
          : Math.min(
              Number(c.original_cents),
              percent(
                Math.max(0, Number(c.paid_cents) - refunded),
                Number(c.commission_bps),
              ),
            );
    await q(
      "UPDATE money_ambassador_commissions SET refund_cents=$2,dispute=$3,net_cents=$4 WHERE payment_intent=$1",
      [intent, refunded, state, net],
    );
    if (
      net !== Number(c.net_cents) ||
      refunded !== Number(c.refund_cents) ||
      state !== c.dispute
    ) {
      await q(
        "UPDATE money_promo_commissions SET revision=revision+1 WHERE payment_id=$1",
        [String(c.payment_id)],
      );
      await audit(q, "stripe", "commission-adjusted", String(c.payment_id), {
        before: c.net_cents,
        after: net,
        refund: refunded,
        dispute: state,
      });
    }
  });
}
export async function closePromoSession(session: Stripe.Checkout.Session) {
  await query(
    "UPDATE money_promo_orders SET status=$2 WHERE order_id IN(SELECT id FROM money_orders WHERE session_id=$1) AND status IN('reserved','pending')",
    [session.id, session.status === "expired" ? "expired" : "failed"],
  );
}
export async function reconcilePromo(
  intent: string,
  provider: () => Stripe = stripeBilling,
) {
  const pi = await provider().paymentIntents.retrieve(intent, {
    expand: ["latest_charge"],
  });
  if (!!pi.livemode !== billingLive()) throw Error("Mode Stripe incompatible.");
  const c = pi.latest_charge;
  if (!c || typeof c === "string")
    throw Error("Paiement à rapprocher avant validation.");
  let state = "";
  if (c.disputed) {
    const ds = await provider().disputes.list({ charge: c.id, limit: 100 });
    if (!ds.data.length) throw Error("Contestation à rapprocher.");
    state = ds.data.find((d) => d.status !== "won")?.status || "won";
  }
  await adjustPromoCommission(intent, c.amount_refunded || 0, state);
}
export async function manualCommission(
  actor: string,
  id: string,
  action: "validate" | "paid" | "cancel",
  revision: number,
  reference = "",
  provider: () => Stripe = stripeBilling,
) {
  await requirePromotionActor(actor);
  const [before] = await query(
    "SELECT c.payment_intent FROM money_ambassador_commissions c JOIN money_promo_commissions p ON p.payment_id=c.payment_id WHERE c.payment_id=$1",
    [id],
  );
  if (!before) throw Error("Commission introuvable.");
  if (action !== "cancel")
    await reconcilePromo(String(before.payment_intent), provider);
  return moneyTransaction(async (q) => {
    const [initial] = await q(
      "SELECT owner_id FROM money_ambassador_commissions WHERE payment_id=$1",
      [id],
    );
    await lock(q, String(initial.owner_id));
    const [c] = await q(
      "SELECT c.*,p.status,p.revision,p.paid_cents AS manual_paid FROM money_ambassador_commissions c JOIN money_promo_commissions p ON p.payment_id=c.payment_id WHERE c.payment_id=$1",
      [id],
    );
    if (!c || Number(c.revision) !== revision)
      throw Error("La commission a changé. Actualise.");
    if (action === "validate") {
      if (
        c.status !== "pending" ||
        Number(c.net_cents) <= 0 ||
        !["", "won"].includes(String(c.dispute)) ||
        String(c.available_at) > new Date().toISOString()
      )
        throw Error("La commission n’est pas encore éligible à la validation.");
      await q(
        "UPDATE money_promo_commissions SET status='validated',validated_at=$2,validated_by=$3,revision=revision+1 WHERE payment_id=$1",
        [id, new Date().toISOString(), actor],
      );
      await q(
        "UPDATE money_ambassador_commissions SET fraud_hold=0 WHERE payment_id=$1",
        [id],
      );
    } else {
      const [reserved] = await q(
        "SELECT (SELECT COALESCE(SUM(a.amount_cents),0) FROM money_wallet_commissions a JOIN money_bank_workflow w ON w.request_id=a.request_id WHERE a.payment_id=$1 AND w.state NOT IN('refused','canceled'))+(SELECT COALESCE(SUM(a.amount_cents),0) FROM money_ambassador_allocations a JOIN money_ambassador_withdrawals w ON w.id=a.withdrawal_id WHERE a.payment_id=$1 AND w.status NOT IN('refused','canceled')) AS n",
        [id],
      );
      if (Number(reserved.n) > 0)
        throw Error("Cette commission est déjà rattachée à un retrait Wallet.");
      if (action === "paid") {
        if (
          c.status !== "validated" ||
          Number(c.net_cents) <= 0 ||
          !["", "won"].includes(String(c.dispute))
        )
          throw Error("Valide cette commission avant de la marquer payée.");
        const ref = z.string().trim().min(3).max(200).parse(reference);
        await q(
          "UPDATE money_promo_commissions SET status='paid',paid_at=$2,paid_by=$3,paid_cents=$4,payment_reference=$5,revision=revision+1 WHERE payment_id=$1",
          [id, new Date().toISOString(), actor, Number(c.net_cents), ref],
        );
      } else {
        if (c.status === "paid")
          throw Error(
            "Une commission déjà payée conserve sa trace de règlement.",
          );
        await q(
          "UPDATE money_promo_commissions SET status='cancelled',revision=revision+1 WHERE payment_id=$1",
          [id],
        );
        await q(
          "UPDATE money_ambassador_commissions SET fraud_hold=1,net_cents=0 WHERE payment_id=$1",
          [id],
        );
      }
    }
    await audit(q, actor, "commission-" + action, id, {
      reference,
      amount: c.net_cents,
    });
  });
}
export async function saveHold(actor: string, days: number, revision: number) {
  await requirePromotionActor(actor);
  z.number().int().min(0).max(365).parse(days);
  await moneyTransaction(async (q) => {
    await lock(q, "promotion-catalog");
    const rows = await q(
      "UPDATE money_promo_config SET hold_days=$1,revision=revision+1 WHERE id='main' AND revision=$2 RETURNING id",
      [days, revision],
    );
    if (!rows.length) throw Error("Le délai a changé. Actualise.");
    await audit(q, actor, "validation-delay", "main", { days });
  });
}
export async function dashboard(actor: string, search = "") {
  await requirePromotionActor(actor);
  const [config] = await query(
    "SELECT * FROM money_promo_config WHERE id='main'",
  );
  const codes = await query(
    `SELECT c.*,COALESCE(p.name,u.name,'Membre') AS owner_name,(SELECT COUNT(*) FROM money_promo_orders o WHERE o.code_id=c.id AND o.status='confirmed') AS uses,(SELECT COUNT(*) FROM money_promo_orders o WHERE o.code_id=c.id AND o.status IN('reserved','pending')) AS reserved FROM money_promo_codes c JOIN "user" u ON u.id=c.owner_id LEFT JOIN profiles p ON p.user_id=c.owner_id WHERE c.status<>'deleted' ORDER BY c.created_at DESC`,
  );
  const transactions = await transactionRows();
  const items = transactions.map(
    (
      t,
    ): Record<string, unknown> & {
      paidCommissionCents: number;
      recoveryCents: number;
      displayStatus: string;
    } => {
      const paid = Number(t.manually_paid || 0) + Number(t.bank_paid || 0),
        net = Number(t.net_cents || 0);
      return {
        ...t,
        paidCommissionCents: paid,
        recoveryCents: Math.max(0, paid - net),
        displayStatus: !t.payment_id
          ? String(t.status)
          : net <= 0 || t.commission_status === "cancelled"
            ? "cancelled"
            : paid >= net
              ? "paid"
              : t.commission_status === "validated"
                ? "validated"
                : "pending",
      };
    },
  );
  const members = search.trim()
    ? await query(
        `SELECT u.id,COALESCE(p.name,u.name,'Membre') AS name,p.role FROM "user" u LEFT JOIN profiles p ON p.user_id=u.id WHERE lower(COALESCE(p.name,u.name,'')) LIKE $1 ORDER BY u.name LIMIT 25`,
        [
          "%" +
            search
              .toLowerCase()
              .replace(/[%_\\]/g, "")
              .slice(0, 80) +
            "%",
        ],
      )
    : [];
  const personal = items.filter((t) => t.owner_id === actor);
  const ownCodes = codes.filter((c) => c.owner_id === actor);
  return {
    mode: moneyMode(),
    ownerId: actor,
    config,
    codes,
    members,
    transactions: items,
    personal: await personalAffiliate(actor),
    audit: await query(
      "SELECT * FROM money_promo_audit ORDER BY created_at DESC LIMIT 100",
    ),
  };
}
export async function repairPending(
  actor: string,
  provider: () => Stripe = stripeBilling,
) {
  await requirePromotionActor(actor);
  const rows = await query(
    "SELECT o.order_id,m.session_id,a.customer_id,o.created_at FROM money_promo_orders o JOIN money_orders m ON m.id=o.order_id JOIN money_accounts a ON a.owner_id=o.buyer_id WHERE o.status IN('reserved','pending') ORDER BY o.created_at LIMIT 100",
  );
  let closed = 0;
  for (const row of rows) {
    let session: Stripe.Checkout.Session | undefined;
    if (row.session_id)
      session = await provider().checkout.sessions.retrieve(
        String(row.session_id),
      );
    else {
      let after: string | undefined,
        complete = false;
      for (let page = 0; page < 10; page++) {
        const list = await provider().checkout.sessions.list({
          customer: String(row.customer_id),
          limit: 100,
          ...(after ? { starting_after: after } : {}),
        });
        session = list.data.find((s) => s.client_reference_id === row.order_id);
        if (session) break;
        if (!list.has_more) {
          complete = true;
          break;
        }
        after = list.data.at(-1)?.id;
      }
      if (
        !session &&
        complete &&
        Date.parse(String(row.created_at)) < Date.now() - 3600000
      ) {
        await query(
          "UPDATE money_promo_orders SET status='failed' WHERE order_id=$1 AND status IN('reserved','pending')",
          [String(row.order_id)],
        );
        closed++;
      }
    }
    if (session) {
      if (!!session.livemode !== billingLive())
        throw Error("Mode Stripe incompatible.");
      if (!row.session_id)
        await query(
          "UPDATE money_orders SET session_id=$2 WHERE id=$1 AND session_id IS NULL",
          [String(row.order_id), session.id],
        );
      if (session.status === "expired") {
        await closePromoSession(session);
        closed++;
      }
    }
  }
  return closed;
}

async function transactionRows(owner?: string) {
  return query(
    `SELECT o.*,c.payment_id,c.payment_intent,c.net_cents,c.refund_cents,c.dispute,c.fraud_hold,c.available_at,p.status AS commission_status,p.revision AS commission_revision,p.paid_cents AS manually_paid,p.payment_reference,COALESCE(u.name,'Membre') AS buyer_name,COALESCE(v.name,'Membre') AS owner_name,COALESCE((SELECT SUM(a.amount_cents) FROM money_wallet_commissions a JOIN money_bank_workflow w ON w.request_id=a.request_id WHERE a.payment_id=c.payment_id AND w.state='paid'),0) AS bank_paid FROM money_promo_orders o LEFT JOIN money_ambassador_commissions c ON c.order_id=o.order_id LEFT JOIN money_promo_commissions p ON p.payment_id=c.payment_id JOIN "user" u ON u.id=o.buyer_id JOIN "user" v ON v.id=o.owner_id ${owner ? "WHERE o.owner_id=$1" : ""} ORDER BY o.created_at DESC LIMIT 300`,
    owner ? [owner] : [],
  );
}
export async function personalAffiliate(owner: string) {
  await requirePromotionActor(owner);
  const codes = await query(
    "SELECT id,code,status,discount_bps,commission_bps,bonus_bps FROM money_promo_codes WHERE owner_id=$1 AND status<>'deleted' ORDER BY created_at DESC",
    [owner],
  );
  const rows = await query(
    `SELECT o.status,o.paid_cents AS order_paid,c.net_cents,c.refund_cents,p.status AS commission_status,p.paid_cents AS direct_paid,COALESCE((SELECT SUM(a.amount_cents) FROM money_wallet_commissions a JOIN money_bank_workflow w ON w.request_id=a.request_id WHERE a.payment_id=c.payment_id AND w.state='paid'),0) AS bank_paid FROM money_promo_orders o LEFT JOIN money_ambassador_commissions c ON c.order_id=o.order_id LEFT JOIN money_promo_commissions p ON p.payment_id=c.payment_id WHERE o.owner_id=$1`,
    [owner],
  );
  const summary = {
    sales: 0,
    revenue: 0,
    pending: 0,
    validated: 0,
    paid: 0,
    recovery: 0,
  };
  for (const r of rows) {
    const paid = Number(r.direct_paid || 0) + Number(r.bank_paid || 0),
      net = Number(r.net_cents || 0),
      revenue = Math.max(0, Number(r.order_paid) - Number(r.refund_cents || 0));
    if (r.status === "confirmed" && revenue > 0) {
      summary.sales++;
      summary.revenue += revenue;
    }
    summary.paid += paid;
    summary.recovery += Math.max(0, paid - net);
    if (r.commission_status === "pending") summary.pending += net;
    if (r.commission_status === "validated")
      summary.validated += Math.max(0, net - paid);
  }
  const transactions = (await transactionRows(owner)).map((t) => {
    const paid = Number(t.manually_paid || 0) + Number(t.bank_paid || 0),
      net = Number(t.net_cents || 0);
    return {
      ...t,
      paidCommissionCents: paid,
      recoveryCents: Math.max(0, paid - net),
      displayStatus: !t.payment_id
        ? t.status
        : net <= 0 || t.commission_status === "cancelled"
          ? "cancelled"
          : paid >= net
            ? "paid"
            : t.commission_status === "validated"
              ? "validated"
              : "pending",
    };
  });
  return { codes, ...summary, transactions };
}
