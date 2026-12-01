import { configurePromotionWebhook } from "@/lib/promotions/webhook";
import { z } from "zod";
import { user, json, guard } from "@/lib/http";
import { promotionActor } from "@/lib/promotions/access";
import {
  dashboard,
  saveCode,
  setCodeStatus,
  saveHold,
  manualCommission,
  repairPending,
} from "@/lib/promotions/service";
export const runtime = "nodejs";
export async function GET(r: Request) {
  const u = await user(r);
  if (!(await promotionActor(u?.id)))
    return json({ error: "Accès refusé." }, 403);
  try {
    return json(
      await dashboard(u!.id, new URL(r.url).searchParams.get("search") || ""),
    );
  } catch {
    return json({ error: "Affiliations indisponibles." }, 503);
  }
}
export async function POST(r: Request) {
  const u = await user(r);
  if (!(await promotionActor(u?.id)))
    return json({ error: "Accès refusé." }, 403);
  const denied = await guard(r);
  if (denied) return denied;
  try {
    const d = await r.json();
    if (d.action === "save") return json({ id: await saveCode(u!.id, d.code) });
    if (d.action === "webhook")
      return json(await configurePromotionWebhook(u!.id));
    if (d.action === "repair")
      return json({ closed: await repairPending(u!.id) });
    if (d.action === "status")
      await setCodeStatus(
        u!.id,
        z.uuid().parse(d.id),
        z.enum(["active", "inactive", "deleted"]).parse(d.status),
        z.number().int().positive().parse(d.revision),
      );
    else if (d.action === "config")
      await saveHold(
        u!.id,
        z.number().int().parse(d.days),
        z.number().int().positive().parse(d.revision),
      );
    else if (d.action === "commission")
      await manualCommission(
        u!.id,
        z.string().min(1).max(200).parse(d.id),
        z.enum(["validate", "paid", "cancel"]).parse(d.transition),
        z.number().int().positive().parse(d.revision),
        z.string().max(200).default("").parse(d.reference),
      );
    else return json({ error: "Action inconnue." }, 400);
    return json({ ok: true });
  } catch (e) {
    return json(
      {
        error:
          e instanceof z.ZodError
            ? "Vérifie les champs."
            : e instanceof Error
              ? e.message
              : "Opération impossible.",
      },
      400,
    );
  }
}
