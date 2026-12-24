import { z } from "zod";
import { commerceActor } from "@/lib/monetization/access";
import { user, json, guard } from "@/lib/http";
import { promotionActor } from "@/lib/promotions/access";
import { quote, personalAffiliate } from "@/lib/promotions/service";
import { limitPromoAttempts, TooManyPromoCodes } from "@/lib/promotions/attempts";
export async function POST(r: Request) {
  const u = await user(r);
  if (!(await promotionActor(u?.id)) && !(await commerceActor(u)))
    return json({ error: "Accès refusé." }, 403);
  const denied = await guard(r);
  if (denied) return denied;
  try {
    const d = z
      .object({ code: z.string().max(32), offer: z.string().max(100) })
      .strict()
      .parse(await r.json());
    return json(await limitPromoAttempts(u!.id, () => quote(u!.id, d.code, d.offer)));
  } catch (e) {
    return json(
      {
        error:
          e instanceof z.ZodError
            ? "Code invalide."
            : e instanceof Error
              ? e.message
              : "Code invalide.",
      },
      e instanceof TooManyPromoCodes ? 429 : 400,
    );
  }
}

export async function GET(r: Request) {
  const u = await user(r);
  if (!(await promotionActor(u?.id)))
    return json({ error: "Accès refusé." }, 403);
  return json(await personalAffiliate(u!.id));
}
