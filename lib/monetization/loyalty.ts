// Programme de fidélité des parrains : chaque parrain finance lui-même ses remises.
// La remise réduit les crédits payés par le débutant, donc la rémunération du parrain (même taux),
// sans toucher aux prix des packs ni à la marge de Mentora.
import { z } from "zod";
import { query } from "./db";
import { principalAccount } from "./access";

// Ouvert à tous les parrains à la demande du propriétaire (2026-12-18). false = seul le compte administrateur principal.
// Passer à true ouvre la fonctionnalité à tous les parrains, sans autre changement.
export const LOYALTY_FOR_ALL_MENTORS = true;
// Garde-fou technique contre les envois abusifs, pas une limite de produit.
export const LOYALTY_MAX_TIERS = 500;

export type LoyaltyTier = { after: number; percent: number };
export type LoyaltyProgram = { enabled: boolean; tiers: LoyaltyTier[] };
export type LoyaltyQuote = {
  baseCredits: number;
  percent: number;
  savedCredits: number;
  finalCredits: number;
  after: number;
};

export const loyaltyInput = z
  .object({
    enabled: z.boolean(),
    tiers: z
      .array(
        z.object({
          after: z.number().int().min(1).max(100000),
          percent: z.number().int().min(1).max(100),
        }).strict(),
      )
      .max(LOYALTY_MAX_TIERS),
    confirmFull: z.boolean().default(false),
  })
  .strict();

/** Trie, refuse les doublons et impose des avantages qui progressent. Retourne une erreur lisible ou les paliers triés. */
export function normalizeTiers(
  tiers: LoyaltyTier[],
  confirmFull: boolean,
): { tiers: LoyaltyTier[] } | { error: string } {
  const sorted = [...tiers].sort((a, b) => a.after - b.after);
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i]!;
    if (!Number.isInteger(t.after) || t.after < 1)
      return { error: "Chaque palier doit demander au moins 1 prestation terminée." };
    if (!Number.isInteger(t.percent) || t.percent < 1 || t.percent > 100)
      return { error: "La réduction doit être un pourcentage entier entre 1 et 100 %." };
    if (i > 0 && sorted[i - 1]!.after === t.after)
      return { error: `Deux paliers demandent ${t.after} prestation${t.after > 1 ? "s" : ""}. Garde un seul palier par nombre de prestations.` };
    if (i > 0 && sorted[i - 1]!.percent >= t.percent)
      return { error: "Chaque palier doit offrir une réduction plus élevée que le précédent." };
  }
  if (sorted.some((t) => t.percent === 100) && !confirmFull)
    return { error: "Confirme la réduction de 100 % : la prestation serait alors gratuite et non rémunérée." };
  return { tiers: sorted };
}

/** Meilleur palier atteint : un seul palier s'applique, jamais plusieurs. */
export function bestTier(tiers: LoyaltyTier[], completed: number) {
  let best: LoyaltyTier | null = null;
  for (const t of tiers) if (completed >= t.after && (!best || t.percent > best.percent)) best = t;
  return best;
}
export function nextTier(tiers: LoyaltyTier[], completed: number) {
  return [...tiers].sort((a, b) => a.after - b.after).find((t) => t.after > completed) || null;
}

/** Arrondi : l'économie est arrondie à l'entier inférieur, le débutant ne paie jamais moins que le pourcentage annoncé. */
export function applyLoyalty(baseCredits: number, tier: LoyaltyTier | null): LoyaltyQuote | null {
  if (!tier || baseCredits <= 0) return null;
  const savedCredits = tier.percent >= 100 ? baseCredits : Math.floor((baseCredits * tier.percent) / 100);
  if (savedCredits <= 0) return null;
  return { baseCredits, percent: tier.percent, savedCredits, finalCredits: baseCredits - savedCredits, after: tier.after };
}

let ready: Promise<void> | null = null;
export function migrateLoyalty() {
  ready ??= query(
    "CREATE TABLE IF NOT EXISTS loyalty_programs(owner_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 0,tiers TEXT NOT NULL DEFAULT '[]',updated_at TEXT NOT NULL)",
  ).then(() => undefined).catch((e) => { ready = null; throw e; });
  return ready;
}

export async function loyaltyAllowed(mentorId: string) {
  return LOYALTY_FOR_ALL_MENTORS || (await principalAccount(mentorId));
}

export async function readProgram(mentorId: string, q: typeof query = query): Promise<LoyaltyProgram> {
  await migrateLoyalty();
  const [row] = await q("SELECT enabled,tiers FROM loyalty_programs WHERE owner_id=$1", [mentorId]);
  if (!row) return { enabled: false, tiers: [] };
  let tiers: LoyaltyTier[] = [];
  try {
    const parsed = z.array(z.object({ after: z.number().int(), percent: z.number().int() })).safeParse(JSON.parse(String(row.tiers)));
    if (parsed.success) tiers = parsed.data;
  } catch {}
  return { enabled: Number(row.enabled) === 1, tiers };
}

/** Programme appliqué aux réservations : vide si le parrain n'y a pas accès ou l'a désactivé. */
export async function activeProgram(mentorId: string, q: typeof query = query) {
  if (!(await loyaltyAllowed(mentorId))) return null;
  const p = await readProgram(mentorId, q);
  return p.enabled && p.tiers.length ? p : null;
}

export async function saveProgram(mentorId: string, input: unknown) {
  const d = loyaltyInput.parse(input);
  const n = normalizeTiers(d.tiers, d.confirmFull);
  if ("error" in n) throw Error(n.error);
  if (d.enabled && !n.tiers.length) throw Error("Ajoute au moins un palier pour activer ton programme.");
  await migrateLoyalty();
  await query(
    "INSERT INTO loyalty_programs(owner_id,enabled,tiers,updated_at) VALUES($1,$2,$3,$4) ON CONFLICT(owner_id) DO UPDATE SET enabled=$2,tiers=$3,updated_at=$4",
    [mentorId, d.enabled ? 1 : 0, JSON.stringify(n.tiers), new Date().toISOString()],
  );
  return { enabled: d.enabled, tiers: n.tiers };
}

/**
 * Prestations réellement terminées (validées) et payantes entre ce débutant et ce parrain.
 * Exclut les gratuites, annulées, refusées, remboursées ; chaque réservation compte une seule fois.
 * Les réservations de test ne comptent que pour le compte administrateur principal (pour ses essais).
 */
export async function completedWith(buyerId: string, mentorId: string, q: typeof query = query, includeTests?: boolean) {
  includeTests ??= await principalAccount(buyerId);
  const rows = await q(
    "SELECT DISTINCT b.id,b.credits,b.snapshot,b.test_booking FROM money_bookings b JOIN money_services s ON s.id=b.service_id WHERE b.owner_id=$1 AND s.owner_id=$2 AND b.status='completed'",
    [buyerId, mentorId],
  );
  return rows.filter((r) => {
    if (Number(r.test_booking) === 1 && !includeTests) return false;
    if (Number(r.credits) > 0) return true;
    // Une prestation payante rendue gratuite par une remise de 100 % reste une prestation payante.
    try { return Number(JSON.parse(String(r.snapshot))?.loyalty?.baseCredits) > 0; } catch { return false; }
  }).length;
}

/** À appeler dans la transaction de réservation : flags calculés avant (accès du parrain, compte principal de l'acheteur). */
export async function loyaltyQuote(
  buyerId: string,
  mentorId: string,
  baseCredits: number,
  q: typeof query,
  flags: { mentorAllowed: boolean; buyerPrincipal: boolean },
) {
  if (!flags.mentorAllowed || baseCredits <= 0) return null;
  const program = await readProgram(mentorId, q);
  if (!program.enabled || !program.tiers.length) return null;
  return applyLoyalty(baseCredits, bestTier(program.tiers, await completedWith(buyerId, mentorId, q, flags.buyerPrincipal)));
}
