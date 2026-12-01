import type Stripe from "stripe";
import { stripeBilling, appOrigin } from "../monetization/stripe";
import { requirePromotionActor } from "./access";
import { billingLive } from "../monetization/mode";
export const promotionEvents = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.updated",
  "charge.dispute.closed",
] as const;
export async function configurePromotionWebhook(
  actor: string,
  provider: () => Stripe = stripeBilling,
) {
  await requirePromotionActor(actor);
  const stripe = provider(),
    list = await stripe.webhookEndpoints.list({ limit: 100 }),
    urls = new Set([
      appOrigin() + "/api/stripe/webhook",
      "https://mentora-resell.vercel.app/api/stripe/webhook",
      "https://relais-parrainage.vercel.app/api/stripe/webhook",
    ]);
  const endpoints = list.data.filter(
    (e) => !!e.livemode === billingLive() && urls.has(e.url.replace(/\/$/, "")),
  );
  if (!endpoints.length)
    throw Error("Webhook Mentora introuvable dans ce mode Stripe.");
  for (const endpoint of endpoints)
    if (
      endpoint.status !== "enabled" ||
      (!endpoint.enabled_events.includes("*") &&
        promotionEvents.some(
          (event) => !endpoint.enabled_events.includes(event),
        ))
    )
      await stripe.webhookEndpoints.update(endpoint.id, {
        disabled: false,
        enabled_events: (endpoint.enabled_events.includes("*")
          ? ["*"]
          : [
              ...new Set([...endpoint.enabled_events, ...promotionEvents]),
            ]) as Stripe.WebhookEndpointUpdateParams.EnabledEvent[],
      });
  return { ok: true };
}
