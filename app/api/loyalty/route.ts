// Programme de fidélité des parrains : lecture publique des paliers, progression du débutant, configuration du parrain.
import { z } from "zod";
import { guard, json, user } from "@/lib/http";
import { query } from "@/lib/monetization/db";
import { principalAccount } from "@/lib/monetization/access";
import {
  activeProgram,
  applyLoyalty,
  bestTier,
  completedWith,
  loyaltyAllowed,
  nextTier,
  readProgram,
  saveProgram,
} from "@/lib/monetization/loyalty";
export const runtime = "nodejs";

async function mentorOf(profileId: string | null, serviceId: string | null) {
  if (serviceId && z.string().uuid().safeParse(serviceId).success) {
    const [s] = await query("SELECT owner_id,data FROM money_services WHERE id=$1 AND archived=0", [serviceId]);
    if (!s) return null;
    let credits = 0;
    try { credits = Math.max(0, Number(JSON.parse(String(s.data)).credits) || 0); } catch {}
    return { mentorId: String(s.owner_id), credits };
  }
  if (profileId) {
    const [p] = await query("SELECT user_id FROM profiles WHERE id=$1 AND role='mentor' AND NOT EXISTS(SELECT 1 FROM profile_blocks b WHERE b.user_id=profiles.user_id)", [profileId]);
    return p ? { mentorId: String(p.user_id), credits: 0 } : null;
  }
  return null;
}

export async function GET(r: Request) {
  try {
    const url = new URL(r.url),
      u = await user(r),
      profile = url.searchParams.get("profile"),
      service = url.searchParams.get("service");
    if (!profile && !service) {
      // Configuration du parrain connecté.
      if (!u) return json({ error: "Connexion requise." }, 401);
      const [me] = await query("SELECT role FROM profiles WHERE user_id=$1", [u.id]);
      const allowed = me?.role === "mentor" && (await loyaltyAllowed(u.id));
      return json({ allowed, program: allowed ? await readProgram(u.id) : null });
    }
    const target = await mentorOf(profile, service);
    if (!target) return json({ program: null });
    const program = await activeProgram(target.mentorId);
    if (!program) return json({ program: null });
    const completed = u ? await completedWith(u.id, target.mentorId, query, await principalAccount(u.id)) : 0;
    const current = bestTier(program.tiers, completed),
      next = nextTier(program.tiers, completed);
    return json({
      program: { tiers: program.tiers },
      viewer: u ? { completed, current, next, remaining: next ? next.after - completed : 0 } : null,
      quote: service && u ? applyLoyalty(target.credits, current) : null,
    });
  } catch {
    return json({ error: "Programme de fidélité indisponible." }, 503);
  }
}

export async function PUT(r: Request) {
  const denied = await guard(r);
  if (denied) return denied;
  const u = await user(r);
  if (!u) return json({ error: "Connexion requise." }, 401);
  const [me] = await query("SELECT role FROM profiles WHERE user_id=$1", [u.id]);
  if (me?.role !== "mentor" || !(await loyaltyAllowed(u.id)))
    return json({ error: "Le programme de fidélité n’est pas encore disponible pour ton compte." }, 403);
  try {
    return json({ program: await saveProgram(u.id, await r.json()) });
  } catch (e) {
    return json({ error: e instanceof z.ZodError ? "Vérifie les valeurs de tes paliers." : (e as Error).message }, 400);
  }
}
