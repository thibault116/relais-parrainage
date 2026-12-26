import { query } from "../db";
/** Un Discord relié depuis le compte permet aussi de s'y connecter. */
export async function allowDiscordLogin(userId: string): Promise<void> {
  const [link] = await query("SELECT discord_id FROM discord_account_links WHERE user_id=$1", [userId]);
  if (!link) return;
  const accountId = String(link.discord_id);
  const [known] = await query('SELECT "userId" FROM account WHERE "providerId"=$1 AND "accountId"=$2', ["discord", accountId]);
  if (known) return;
  const { getAuth } = await import("../auth");
  await (await getAuth().$context).internalAdapter.createAccount({ userId, accountId, providerId: "discord" });
}
