import { query } from "../monetization/db";
export const promoAttemptLimit = 10;
const windowMs = 60 * 60 * 1000;
export class UnknownPromoCode extends Error {}
export class TooManyPromoCodes extends Error {}
// Chaque essai est inscrit avant d'être compté : des demandes envoyées en même temps ne contournent pas la limite.
// Seuls les codes refusés restent inscrits, une heure au plus.
export async function limitPromoAttempts<T>(buyer: string, work: () => Promise<T>): Promise<T> {
  const id = crypto.randomUUID(),
    now = Date.now(),
    forget = () => query("DELETE FROM money_promo_attempts WHERE id=$1", [id]);
  await query("DELETE FROM money_promo_attempts WHERE created_at<=$1", [new Date(now - windowMs).toISOString()]);
  await query("INSERT INTO money_promo_attempts(id,buyer_id,created_at) VALUES($1,$2,$3)", [id, buyer, new Date(now).toISOString()]);
  const [seen] = await query("SELECT COUNT(*) AS n,MIN(created_at) AS first FROM money_promo_attempts WHERE buyer_id=$1", [buyer]);
  if (Number(seen.n) > promoAttemptLimit) {
    await forget();
    const minutes = Math.max(1, Math.ceil((Date.parse(String(seen.first)) + windowMs - now) / 60000));
    throw new TooManyPromoCodes(`Trop de codes refusés. Réessaie dans ${minutes} minute${minutes > 1 ? "s" : ""}, ou continue sans code.`);
  }
  try {
    const result = await work();
    await forget();
    return result;
  } catch (e) {
    if (!(e instanceof UnknownPromoCode)) await forget();
    throw e;
  }
}
