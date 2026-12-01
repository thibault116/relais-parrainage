import { query } from "../db";
import { CRM_OWNER_EMAIL, isCrmOwner } from "../crm";
import { canUseFeature } from "../beta";
export async function migratePromotionAccess() {
  await query(
    "CREATE TABLE IF NOT EXISTS private_feature_owners(feature TEXT PRIMARY KEY,user_id TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1)",
  );
  await query(
    `INSERT INTO private_feature_owners(feature,user_id) SELECT 'promoAffiliations',u.id FROM "user" u JOIN moderators m ON m.user_id=u.id WHERE lower(u.email)=$1 ON CONFLICT(feature) DO NOTHING`,
    [CRM_OWNER_EMAIL],
  );
}
export async function promotionActor(id: string | null | undefined) {
  if (!id) return false;
  const [row] = await query(
    `SELECT u.id,u.email FROM private_feature_owners f JOIN "user" u ON u.id=f.user_id WHERE f.feature='promoAffiliations' AND f.enabled=1 AND u.id=$1 AND NOT EXISTS(SELECT 1 FROM profile_blocks b WHERE b.user_id=u.id)`,
    [id],
  );
  return (
    !!row &&
    (await isCrmOwner({ id: String(row.id), email: String(row.email) })) &&
    (await canUseFeature(id, "promoAffiliations"))
  );
}
export async function requirePromotionActor(id: string) {
  if (!(await promotionActor(id)))
    throw Error("Accès réservé au compte administrateur principal.");
}
