import { z } from "zod";
import { query } from "../db";
import { CRM_OWNER_EMAIL } from "../crm";
import { canUseFeature } from "../beta";
import { balance } from "../monetization/store";
import { query as moneyQuery } from "../monetization/db";
export async function migrateMemberUI() {
  await query(
    "CREATE TABLE IF NOT EXISTS private_feature_owners(feature TEXT PRIMARY KEY,user_id TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1)",
  );
  await query(
    `INSERT INTO private_feature_owners(feature,user_id) SELECT 'memberUiV2',u.id FROM "user" u JOIN moderators m ON m.user_id=u.id WHERE lower(u.email)=$1 ON CONFLICT(feature) DO NOTHING`,
    [CRM_OWNER_EMAIL],
  );
  await query(
    "CREATE TABLE IF NOT EXISTS member_ui_preferences(user_id TEXT PRIMARY KEY,enabled INTEGER NOT NULL DEFAULT 1,tour_step INTEGER NOT NULL DEFAULT 0,tour_state TEXT NOT NULL DEFAULT 'new',updated_at TEXT NOT NULL)",
  );
}
export async function memberUIActor(id: string | null | undefined) {
  if (!id) return false;
  // Public since 2026-12-02: every signed-in, non-blocked member may use it while the feature is released.
  // Admin tools inside the interface keep their own server-side checks.
  const [u] = await query(
    `SELECT u.id FROM "user" u WHERE u.id=$1 AND NOT EXISTS(SELECT 1 FROM profile_blocks WHERE user_id=u.id)`,
    [id],
  );
  return !!u && (await canUseFeature(id, "memberUiV2"));
}
export const preferenceInput = z
  .object({
    enabled: z.boolean().optional(),
    tourStep: z.number().int().min(0).max(30).optional(),
    tourState: z.enum(["new", "active", "paused", "done"]).optional(),
  })
  .strict();
export async function memberUIPreferences(id: string) {
  if (!(await memberUIActor(id))) throw Error("Accès refusé.");
  await query(
    "INSERT INTO member_ui_preferences(user_id,updated_at) VALUES($1,$2) ON CONFLICT(user_id) DO NOTHING",
    [id, new Date().toISOString()],
  );
  const [row] = await query(
    "SELECT * FROM member_ui_preferences WHERE user_id=$1",
    [id],
  );
  return {
    userId: id,
    enabled: true, // The legacy interface was retired on 2026-12-02: everyone stays on the new one.
    tourStep: Number(row.tour_step),
    tourState: String(row.tour_state),
    balance: await balance(moneyQuery, id),
  };
}
export async function saveMemberUI(id: string, input: unknown) {
  if (!(await memberUIActor(id))) throw Error("Accès refusé.");
  const d = preferenceInput.parse(input);
  await memberUIPreferences(id);
  await query(
    "UPDATE member_ui_preferences SET enabled=COALESCE($2,enabled),tour_step=COALESCE($3,tour_step),tour_state=COALESCE($4,tour_state),updated_at=$5 WHERE user_id=$1",
    [
      id,
      d.enabled === undefined ? null : d.enabled ? 1 : 0,
      d.tourStep ?? null,
      d.tourState ?? null,
      new Date().toISOString(),
    ],
  );
  return memberUIPreferences(id);
}
