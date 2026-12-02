import { z } from "zod";
import { user, guard, json } from "@/lib/http";
import { isCrmOwner } from "@/lib/crm";
import { pilotOnboarding, pilotOverview, pilotResume, pilotWithdraw } from "@/lib/monetization/connect-pilot";
import { safeStripeFailure } from "@/lib/monetization/payout-diagnostics";
export const runtime = "nodejs";
export const maxDuration = 60;
const refused = () => json({ error: "Accès réservé au compte administrateur principal." }, 403);
export async function GET(request: Request) {
  const actor = await user(request);
  if (!await isCrmOwner(actor)) return refused();
  try { return json(await pilotOverview(actor!.id)); }
  catch { return json({ error: "Essai Stripe indisponible." }, 503); }
}
const mutation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("setup"), country: z.string() }).strict(),
  z.object({ action: z.literal("withdraw"), key: z.string().uuid(), cents: z.number().int(), confirmReal: z.literal(true) }).strict(),
  z.object({ action: z.literal("resume"), id: z.string().uuid() }).strict(),
]);
export async function POST(request: Request) {
  const actor = await user(request);
  if (!await isCrmOwner(actor)) return refused();
  const denied = await guard(request); if (denied) return denied;
  try {
    const d = mutation.parse(await request.json());
    if (d.action === "setup") return json({ url: await pilotOnboarding(actor!.id, d.country) });
    if (d.action === "withdraw") return json({ withdrawal: await pilotWithdraw(actor!.id, d.key, d.cents) });
    return json({ withdrawal: await pilotResume(actor!.id, d.id) });
  } catch (e) {
    return json({ error: e instanceof z.ZodError ? "Vérifie le montant et le pays." : safeStripeFailure(e).message }, 400);
  }
}
