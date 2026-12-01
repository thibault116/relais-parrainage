import {configurePromotionWebhook} from "../promotions/webhook";
import {requirePromotionActor,promotionActor} from "../promotions/access";
import {reserve as reservePromo,assertNoFirstReservation,validatedOrder,recordPromoCommission,adjustPromoCommission,closePromoSession,reconcilePromo} from "../promotions/service";
import {ambassadorTransferEvent} from "../ambassadors/withdrawals";
import {promoQuote,recordAttribution,validatePromoPayment,recordCommission,adjustCommission} from "../ambassadors/service";
import {hasCurrentTestCredits,repricedPayment} from "./test-wallet";
import {billingLive,moneyMode} from "./mode";
import Stripe from "stripe";
import { query } from "./db";
import { isCrmOwner } from "../crm";
import {commerceActor,allowedPurchase} from "./access";
import { adminCreditOffer, checkoutOffer, offer, plans, isSubscriptionOffer, currentCheckoutCode } from "./catalog";
import { lock, entry, moneyTransaction } from "./store";
import { stripeBilling, returnUrl } from "./stripe";
export const objectId = (v: unknown): string =>
  typeof v === "string"
    ? v
    : v && typeof v === "object" && "id" in v
      ? String(v.id)
      : "";
export async function customer(owner: string, provider:()=>Stripe=stripeBilling) {
  const a = (
    await query("SELECT * FROM money_accounts WHERE owner_id=$1", [owner])
  )[0];
  if (a?.customer_id) return String(a.customer_id);
  const c = await provider().customers.create(
    { name: billingLive()?"Membre Mentora":"Mentora · essai administrateur" },
    { idempotencyKey: `mentora-${moneyMode()}-customer:${owner}` },
  );
  if (!!c.livemode!==billingLive()) throw Error("Mode réel refusé");
  await query(
    "INSERT INTO money_accounts(owner_id,customer_id) VALUES($1,$2) ON CONFLICT(owner_id) DO UPDATE SET customer_id=excluded.customer_id",
    [owner, c.id],
  );
  return c.id;
}
export async function checkout(
  owner: string,
  code: string,
  key: string,
  destination: "admin" | "billing" | "credits" | "ambassador" = "admin",
  acceptedTermsVersion?: string,
  provider:()=>Stripe=stripeBilling,
  promotionCode?: string,
  privatePromoCode?:string,
  expectedPromotion?:{revision:number;paidCents:number},
) {
  if(code===adminCreditOffer.id)await requirePromotionActor(owner);
  if(privatePromoCode){await requirePromotionActor(owner);if(promotionCode)throw Error("Un seul code promo est autorisé.");}
  const [accountUser]=await query('SELECT id,email FROM "user" WHERE id=$1',[owner]);
  const actor=await commerceActor(accountUser?{id:String(accountUser.id),email:String(accountUser.email)}:null);
  if(!actor||!allowedPurchase(code,actor.owner))throw Error("Offre indisponible pour ce compte.");
  const item = checkoutOffer(code);
  if (!item || !item.cents) throw Error("Offre inconnue");
  if(isSubscriptionOffer(item))throw Error("Les nouveaux abonnements ne sont plus disponibles.");
  if(item.cents<50)throw Error("Le paiement doit atteindre 0,50 € minimum (25 crédits au tarif standard).");
  const s = provider(),
    cid = await customer(owner,provider),
    subscription = isSubscriptionOffer(item) ? item : null;
  if(privatePromoCode){await configurePromotionWebhook(owner,provider);return privateCheckout(owner,code,key,destination,acceptedTermsVersion,provider,cid,privatePromoCode,expectedPromotion);}
  // Keep one pending/active subscription per owner, including concurrent tabs.
  return moneyTransaction(async (q) => {
    await lock(q, owner);
    const id = `${billingLive()?"live:":""}${owner}:${key}`;
    const prior = (await q("SELECT * FROM money_orders WHERE id=$1", [id]))[0];
    if (prior) {
      if (prior.offer !== code) throw Error("Requête déjà utilisée");
      const [applied] = await q("SELECT code FROM money_promo_orders WHERE order_id=$1 UNION ALL SELECT code FROM money_ambassador_orders WHERE order_id=$1", [id]);
      if (String(applied?.code || "") !== ((privatePromoCode||promotionCode)?.trim().toUpperCase() || "")) throw Error("Requête déjà utilisée avec un autre code promotionnel.");
      if (acceptedTermsVersion) {
        const [acceptance] = await q("SELECT version FROM legal_checkout_acceptances WHERE order_id=$1", [id]);
        if (acceptance?.version !== acceptedTermsVersion)
          throw Error("Cette session ne correspond pas à la version des conditions acceptée.");
      }
      return (await s.checkout.sessions.retrieve(String(prior.session_id))).url;
    }
    if(actor.owner&&await promotionActor(owner))await assertNoFirstReservation(q,owner,id);
    const promotion = promotionCode ? await promoQuote(owner,promotionCode,code,q) : null;
    if (acceptedTermsVersion) {
      await q(
        `INSERT INTO legal_checkout_acceptances(order_id,owner_id,version,offer,amount_cents,credits,period,accepted_at)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
        [id, owner, acceptedTermsVersion, code, promotion?.paidCents ?? item.cents, item.credits, subscription?.period ?? null, new Date().toISOString()],
      );
    }
    if (subscription) {
      const list = await s.subscriptions.list({
        customer: cid,
        status: "all",
        limit: 100,
      });
      if (
        list.data.some(
          (x) => !["canceled", "incomplete_expired"].includes(x.status),
        )
      )
        throw Error(
          "Un abonnement existe déjà. Gère-le avant d’en ouvrir un autre.",
        );
      const open = await s.checkout.sessions.list({
        customer: cid,
        status: "open",
        limit: 100,
      });
      for (const pending of open.data.filter(
        (x) => x.mode === "subscription",
      )) {
        try {
          await s.checkout.sessions.expire(pending.id);
        } catch {
          const current = await s.checkout.sessions.retrieve(pending.id);
          if (current.status !== "expired")
            throw Error(
              "Le paiement précédent est en cours de confirmation. Actualise ton portefeuille avant de recommencer.",
            );
        }
      }
    }
    const session = await s.checkout.sessions.create(
      {
        customer: cid,
        mode: subscription ? "subscription" : "payment",
        branding_settings:{display_name:"Mentora"},
        integration_identifier: "mentora_private_abcdwxyz",
        client_reference_id: id,
        ...(promotion ? {discounts:[{promotion_code:promotion.promotionId}]} : {}),
        expires_at: Math.floor(Date.now() / 1000) + 1800,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "eur",
              unit_amount: item.cents,
              product_data: { name: `Mentora ${item.name}${billingLive()?"":" · TEST"}` },
              ...(subscription
                ? { recurring: { interval: subscription.period } }
                : {}),
            },
          },
        ],
        ...(subscription
          ? { subscription_data: { metadata: { mentora_plan: subscription.planId,mentora_offer:code } } }
          : { invoice_creation: { enabled: true } }),
        success_url: returnUrl(destination),
        cancel_url: returnUrl(destination),
      },
      { idempotencyKey: `checkout:${id}` },
    );
    if (!!session.livemode!==billingLive()) throw Error("Mode réel refusé");
    await q(
      "INSERT INTO money_orders(id,owner_id,offer,session_id,created_at) VALUES($1,$2,$3,$4,$5)",
      [id, owner, code, session.id, new Date().toISOString()],
    );
    if(promotion) await recordAttribution(q,id,owner,promotion);
    return session.url;
  });
}
export async function syncSubscription(
  owner: string,
  sub: Stripe.Subscription,
) {
  if (!!sub.livemode!==billingLive()) throw Error("Mode réel refusé");
  const plan = offer(sub.metadata.mentora_plan);
  if (!plan || !plans.some((p) => p.id === plan.id)) return;
  const account = (
    await query(
      "SELECT subscription_id FROM money_accounts WHERE owner_id=$1",
      [owner],
    )
  )[0];
  if (account?.subscription_id && account.subscription_id !== sub.id) {
    const current = await stripeBilling().subscriptions.retrieve(
      String(account.subscription_id),
    );
    if (current.created > sub.created) return;
  }
  await query(
    "UPDATE money_accounts SET subscription_id=$1,plan=$2,status=$3,cancel_at_end=$4 WHERE owner_id=$5 AND customer_id=$6",
    [
      sub.id,
      ["active", "trialing"].includes(sub.status) ? plan.id : "free",
      sub.status,
      sub.cancel_at_period_end ? 1 : 0,
      owner,
      objectId(sub.customer),
    ],
  );
}
async function ownerOf(customerId: string) {
  const a = (
    await query("SELECT owner_id FROM money_accounts WHERE customer_id=$1", [
      customerId,
    ])
  )[0];
  if (!a) return null;
  const u = (
    await query('SELECT id,email FROM "user" WHERE id=$1', [String(a.owner_id)])
  )[0];
  // A signed payment remains reconcilable even if the member later opts out or is blocked.
  if (!u || (!billingLive() && !(await isCrmOwner({id:String(u.id),email:String(u.email)})))) return null;
  return String(a.owner_id);
}
export async function recordPaid(
  owner: string,
  id: string,
  pi: string,
  amount: number,
  credits: number,
  url: string | null,
) {
  return moneyTransaction(async (q) => {
    await lock(q, owner);
    let awarded=credits;
    if(!billingLive()&&(await q("SELECT owner_id FROM money_test_wallet_updates WHERE owner_id=$1",[owner])).length){
      const [order]=await q("SELECT offer FROM money_orders WHERE session_id=$1 AND owner_id=$2",[id,owner]);
      awarded=repricedPayment({id,amount,credits,refund_amount:0,reversed_credits:0,offer:order?String(order.offer):null});
    }
    await q(
      "INSERT INTO money_payments(id,owner_id,payment_intent,amount,credits,invoice_url,created_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO NOTHING",
      [id, owner, pi || null, amount, awarded, url, new Date().toISOString()],
    );
    await entry(
      q,
      owner,
      awarded,
      billingLive()?"Paiement Stripe confirmé":"Paiement Stripe test confirmé",
      `payment:${id}`,
    );
  });
}
export async function recordRefund(pi: string, amount: number) {
  return moneyTransaction(async (q) => {
    const row = (
      await q("SELECT * FROM money_payments WHERE payment_intent=$1", [pi])
    )[0];
    if (!row) return false;
    await lock(q, String(row.owner_id));
    const p = (
      await q("SELECT * FROM money_payments WHERE id=$1", [String(row.id)])
    )[0];
    const refunded = Math.max(
      Number(p.refund_amount),
      Math.min(amount, Number(p.amount)),
    );
    const reversed = Math.min(
      Number(p.credits),
      Math.ceil((Number(p.credits) * refunded) / Number(p.amount)),
    );
    const delta = reversed - Number(p.reversed_credits);
    if (delta > 0)
      await entry(
        q,
        String(p.owner_id),
        -delta,
        billingLive()?"Remboursement Stripe":"Remboursement Stripe test",
        `refund:${p.id}:${refunded}`,
      );
    await q(
      "UPDATE money_payments SET refund_amount=$1,reversed_credits=$2 WHERE id=$3",
      [refunded, reversed, String(p.id)],
    );
    return true;
  }).then(async result=>{if(result){await adjustCommission(pi,amount);await adjustPromoCommission(pi,amount);}return result;});
}
export async function reconcileRefund(pi: string,provider:()=>Stripe=stripeBilling) {
  if (!pi) return;
  const intent = await provider().paymentIntents.retrieve(pi, {
    expand: ["latest_charge"],
  });
  const charge = intent.latest_charge;
  if (charge && typeof charge !== "string") {
    if(charge.amount_refunded)await recordRefund(pi, charge.amount_refunded);
    if((await query("SELECT p.payment_id FROM money_promo_commissions p JOIN money_ambassador_commissions c ON c.payment_id=p.payment_id WHERE c.payment_intent=$1",[pi])).length)await reconcilePromo(pi,provider);
    if(!billingLive()&&(await query("SELECT payment_id FROM money_ambassador_commissions WHERE payment_intent=$1",[pi])).length){
      let dispute="";
      if(charge.disputed){
        const list=await provider().disputes.list({charge:charge.id,limit:100});
        if(!list.data.length)throw Error("Contestation à rapprocher avant de valider la commission.");
        dispute=list.data.find(d=>d.status!=="won")?.status||"won";
      }
      await adjustCommission(pi,charge.amount_refunded||0,dispute);
    }
  }

}
export async function handleEvent(event: Stripe.Event,provider:()=>Stripe=stripeBilling) {
  if (!!event.livemode!==billingLive()) throw Error("Événement réel refusé");
  if (
    (await query("SELECT id FROM money_events WHERE id=$1", [event.id])).length
  )
    return;
  const s = provider();
  if(!billingLive())await ambassadorTransferEvent(event,provider);
  if (
    [
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed",
      "checkout.session.expired",
    ].includes(event.type)
  ) {
    const session = await s.checkout.sessions.retrieve(
      objectId(event.data.object),
    );
    if (!!session.livemode!==billingLive()) throw Error("Mode réel refusé");
    const owner = await ownerOf(objectId(session.customer));
    if (owner) {
      const order = (
        await query(
          "SELECT * FROM money_orders WHERE owner_id=$2 AND (session_id=$1 OR (session_id IS NULL AND id=$3 AND EXISTS(SELECT 1 FROM money_promo_orders p WHERE p.order_id=money_orders.id)))",
          [session.id, owner,session.client_reference_id||""],
        )
      )[0];
      if (!order) throw Error("Commande locale pas encore disponible");
      if (session.mode === "subscription" && session.subscription)
        await syncSubscription(
          owner,
          await s.subscriptions.retrieve(objectId(session.subscription)),
        );
      if(session.payment_status!=="paid"&&event.type==="checkout.session.expired"&&session.status==="expired")await closePromoSession(session);
      if(session.payment_status!=="paid"&&event.type==="checkout.session.async_payment_failed")await closePromoSession(session);
      if (session.mode === "payment" && session.payment_status === "paid") {
        const privatePromotion=await validatedOrder(String(order.id),session);
        const promotion = privatePromotion||await validatePromoPayment(String(order.id),session,provider);
        if(privatePromotion&&!order.session_id)await query("UPDATE money_orders SET session_id=$2 WHERE id=$1 AND session_id IS NULL",[String(order.id),session.id]);
        const item = checkoutOffer(String(order.offer));
        if (
          !item ||
          isSubscriptionOffer(item) ||
          session.currency !== "eur" ||
          session.amount_total !== (promotion ? Number(promotion.paid_cents) : item.cents)
        )
          throw Error("Montant inattendu");
        const invoice = session.invoice
          ? await s.invoices.retrieve(objectId(session.invoice))
          : null;
        await recordPaid(
          owner,
          session.id,
          objectId(session.payment_intent),
          promotion ? Number(promotion.paid_cents) : item.cents,
          promotion ? Number(promotion.credits) : item.credits,
          invoice?.hosted_invoice_url ?? null,
        );
        if(privatePromotion)await recordPromoCommission(String(order.id),session.id,objectId(session.payment_intent),event.created);
        if(promotion&&!privatePromotion) await recordCommission(String(order.id),session.id,objectId(session.payment_intent),event.created);
        await reconcileRefund(objectId(session.payment_intent),provider);
      }
    }
  } else if (
    event.type === "invoice.paid" ||
    event.type === "invoice.payment_failed"
  ) {
    const invoice = await s.invoices.retrieve(objectId(event.data.object));
    const owner = await ownerOf(objectId(invoice.customer));
    const subId = objectId(invoice.parent?.subscription_details?.subscription);
    if (owner && subId) {
      const sub = await s.subscriptions.retrieve(subId);
      await syncSubscription(owner, sub);
      if (
        event.type === "invoice.paid" &&
        invoice.status === "paid" &&
        ["subscription_create", "subscription_cycle"].includes(
          String(invoice.billing_reason),
        )
      ) {
        const billedMetadata = invoice.parent?.subscription_details?.metadata ?? sub.metadata;
        const billedPlan = billedMetadata.mentora_plan;
        const recurringLine = invoice.lines.data.find(
          (line) => line.parent?.type === "subscription_item_details" &&
            !line.parent.subscription_item_details?.proration,
        );
        const priceId = recurringLine?.pricing?.price_details?.price;
        const billedPrice = priceId ? await s.prices.retrieve(objectId(priceId)) : null;
        const interval = billedPrice?.recurring?.interval ??
          sub.items.data[0]?.price.recurring?.interval;
        const planCode=interval === "year" ? `${billedPlan}-annual` : billedPlan;
        const item = checkoutOffer(await hasCurrentTestCredits(owner)?currentCheckoutCode(planCode):(billedMetadata.mentora_offer || planCode));
        if (!item || !(isSubscriptionOffer(item))) return;
        if (
          !!invoice.livemode!==billingLive() ||
          invoice.currency !== "eur" ||
          invoice.amount_paid !== item.cents
        )
          throw Error("Facture inattendue");
        const payments = await s.invoicePayments.list({
          invoice: invoice.id,
          limit: 100,
        });
        const pi =
          payments.data
            .map((p) => objectId(p.payment.payment_intent))
            .find(Boolean) || "";
        if (!pi) throw Error("Paiement de facture pas encore disponible");
        await recordPaid(
          owner,
          invoice.id,
          pi,
          item.cents,
          item.credits,
          invoice.hosted_invoice_url ?? null,
        );
        await reconcileRefund(pi);
      }
    }
  } else if (event.type.startsWith("customer.subscription.")) {
    const sub = await s.subscriptions.retrieve(objectId(event.data.object));
    const owner = await ownerOf(objectId(sub.customer));
    if (owner) await syncSubscription(owner, sub);
  } else if (event.type.startsWith("charge.dispute.")) {
    const dispute = await s.disputes.retrieve(objectId(event.data.object));
    if(!!dispute.livemode!==billingLive())throw Error("Mode Stripe incompatible.");
    if(!billingLive())await adjustCommission(objectId(dispute.payment_intent),undefined,dispute.status);
    await adjustPromoCommission(objectId(dispute.payment_intent),undefined,dispute.status);
  } else if (event.type === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    const owner = await ownerOf(objectId(charge.customer));
    if (
      owner &&
      !(await recordRefund(
        objectId(charge.payment_intent),
        charge.amount_refunded,
      ))
    )
      throw Error("Paiement initial non encore enregistré");
  }
  await query(
    "INSERT INTO money_events(id,created_at) VALUES($1,$2) ON CONFLICT(id) DO NOTHING",
    [event.id, new Date().toISOString()],
  );
}
export async function portal(
  owner: string,
  destination: "admin" | "billing" | "credits" = "admin",
) {
  const cid = await customer(owner),
    s = stripeBilling();
  const config = await s.billingPortal.configurations.create(
    {
      business_profile: { headline: billingLive()?"Mentora · abonnement et facturation":"Mentora · environnement de test privé" },
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: "at_period_end" },
      },
    },
    { idempotencyKey: `mentora-${moneyMode()}-portal-v1` },
  );
  return (
    await s.billingPortal.sessions.create({
      customer: cid,
      configuration: config.id,
      return_url: returnUrl(destination),
    })
  ).url;
}

async function privateCheckout(owner:string,code:string,key:string,destination:"admin"|"billing"|"credits"|"ambassador",terms:string|undefined,provider:()=>Stripe,cid:string,promoCode:string,expected?:{revision:number;paidCents:number}){
 const id=`${billingLive()?"live:":""}${owner}:${key}`,item=checkoutOffer(code)!;
 const snapshot=await moneyTransaction(async q=>{
  await lock(q,owner);const [old]=await q('SELECT * FROM money_orders WHERE id=$1',[id]);
  if(old){const [p]=await q('SELECT * FROM money_promo_orders WHERE order_id=$1',[id]);if(!p||old.offer!==code||p.code!==promoCode.trim().toUpperCase()||expected&&(Number(p.code_revision)!==expected.revision||Number(p.paid_cents)!==expected.paidCents))throw Error('Requête déjà utilisée avec une autre offre ou un autre code.');if(terms){const [acceptance]=await q('SELECT version FROM legal_checkout_acceptances WHERE order_id=$1',[id]);if(acceptance?.version!==terms)throw Error('Conditions de paiement incompatibles.');}return{order:old,promo:p};}
  await assertNoFirstReservation(q,owner,id);const p=await reservePromo(q,owner,id,promoCode,code,provider,expected);
  const now=new Date().toISOString();await q('INSERT INTO money_orders(id,owner_id,offer,created_at) VALUES($1,$2,$3,$4)',[id,owner,code,now]);
  if(terms)await q('INSERT INTO legal_checkout_acceptances(order_id,owner_id,version,offer,amount_cents,credits,period,accepted_at) VALUES($1,$2,$3,$4,$5,$6,NULL,$7)',[id,owner,terms,code,p.paidCents,p.credits,now]);
  const [order]=await q('SELECT * FROM money_orders WHERE id=$1',[id]),[promo]=await q('SELECT * FROM money_promo_orders WHERE order_id=$1',[id]);return{order,promo};
 });
 if(snapshot.order.session_id){const session=await provider().checkout.sessions.retrieve(String(snapshot.order.session_id));if(session.status==='expired'){await closePromoSession(session);throw Error('Cette session a expiré. Ferme puis rouvre le paiement.');}return session.url;}
 const p=snapshot.promo;
 const session=await provider().checkout.sessions.create({customer:cid,mode:'payment',branding_settings:{display_name:'Mentora'},client_reference_id:id,expires_at:Math.floor(Date.parse(String(snapshot.order.created_at))/1000)+3600,...(p.coupon_id?{discounts:[{coupon:String(p.coupon_id)}]}:{}),line_items:[{quantity:1,price_data:{currency:'eur',unit_amount:Number(p.gross_cents),product_data:{name:`Mentora ${item.name}`}}}],invoice_creation:{enabled:true},success_url:returnUrl(destination),cancel_url:returnUrl(destination)},{idempotencyKey:`checkout:${id}`});
 if(!!session.livemode!==billingLive())throw Error('Mode Stripe incompatible.');
 await moneyTransaction(async q=>{await lock(q,owner);await q('UPDATE money_orders SET session_id=$2 WHERE id=$1 AND (session_id IS NULL OR session_id=$2)',[id,session.id]);await q("UPDATE money_promo_orders SET status='pending' WHERE order_id=$1 AND status='reserved'",[id]);});
 return session.url;
}
