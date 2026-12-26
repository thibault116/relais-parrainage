// Connexion avec Discord ou Google. Un bouton n'apparaît que si ses clés sont en place sur le serveur.
import { query } from "./db";
import { allowDiscordLogin } from "./discord-account/login";
import { SITE_ORIGIN } from "./site";

export function socialLogins() {
  return {
    discord: !!(process.env.DISCORD_TICKET_APPLICATION_ID && process.env.DISCORD_OAUTH_CLIENT_SECRET),
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  };
}
/** Discord n'accepte que l'adresse déjà déclarée pour relier un compte : la connexion passe par la même route, qui fait le tri. */
export const discordRedirect = `${SITE_ORIGIN}/api/discord-account/callback`;

type Profile = { id: string; email?: string | null; verified?: boolean };
/**
 * Quel compte Mentora ouvre ce Discord ? S'il est déjà relié à un membre, c'est ce compte-là, même si les e-mails sont différents :
 * sans ça, la personne se retrouverait avec un deuxième compte vide.
 * Sans e-mail rendu, la connexion est refusée avec « email_not_found ».
 */
export async function discordMember(p: Profile): Promise<{ email?: string; image: undefined }> {
  const refused = { email: "", image: undefined };
  const kept = { image: undefined };
  const [known] = await query('SELECT "userId" FROM account WHERE "providerId"=$1 AND "accountId"=$2', ["discord", p.id]);
  if (known) return p.email ? kept : { ...kept, email: `${p.id}@discord.invalid` };
  if (!p.email || p.verified !== true) return refused;
  const [link] = await query(
    'SELECT u.id,u.email,u."emailVerified" AS proven FROM discord_account_links l JOIN "user" u ON u.id=l.user_id WHERE l.discord_id=$1',
    [p.id],
  );
  if (!link) return kept;
  if (!link.proven) { await allowDiscordLogin(String(link.id)); return kept; }
  // Compte repris avec un code par e-mail : un Discord relié avant cette preuve ne suffit plus à l'ouvrir.
  return String(link.email).toLowerCase() === p.email.toLowerCase() ? kept : refused;
}
