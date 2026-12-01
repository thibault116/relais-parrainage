import { query } from "../db";
import { canUseFeature } from "../beta";
export async function discordAccountAllowed(userId: string | undefined) {
  if (!userId) return false;
  const [member] = await query(
    "SELECT p.user_id FROM profiles p WHERE p.user_id=$1 AND NOT EXISTS(SELECT 1 FROM profile_blocks WHERE user_id=p.user_id)",
    [userId],
  );
  return !!member && (await canUseFeature(userId, "discordAccount"));
}
