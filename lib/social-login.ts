// Connexion avec Discord, Google ou Apple. Un bouton n'apparaît que si ses clés sont en place sur le serveur.
import { createPrivateKey, sign } from "node:crypto";
import { query } from "./db";
import { allowDiscordLogin } from "./discord-account/login";
import { SITE_ORIGIN } from "./site";

export function socialLogins() {
  return {
    discord: !!(process.env.DISCORD_TICKET_APPLICATION_ID && process.env.DISCORD_OAUTH_CLIENT_SECRET),
    // Google n’accepte que l’adresse du vrai site : le bouton reste caché ailleurs.
    google: process.env.VERCEL_ENV === "production" || process.env.GOOGLE_LOGIN_LOCAL === "1",
    apple: !!(process.env.APPLE_CLIENT_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID && applePrivateKey()),
  };
}
export const APPLE_ORIGIN = "https://appleid.apple.com";
/** Vercel garde parfois les retours à la ligne sous forme de « \\n ». Une clé illisible masque le bouton au lieu de casser toute la connexion. */
function applePrivateKey() {
  const raw = process.env.APPLE_PRIVATE_KEY;
  if (!raw) return null;
  try { return createPrivateKey(raw.replace(/\\n/g, "\n").trim()); } catch { console.error("APPLE_PRIVATE_KEY illisible."); return null; }
}
/** Apple veut un secret signé, valable six mois au plus : on le refait à chaque démarrage, il n'y a rien à renouveler à la main. */
export function appleSecret(now = Math.floor(Date.now() / 1000)) {
  const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const body = `${part({ alg: "ES256", kid: process.env.APPLE_KEY_ID })}.${part({ iss: process.env.APPLE_TEAM_ID, iat: now, exp: now + 150 * 86400, aud: APPLE_ORIGIN, sub: process.env.APPLE_CLIENT_ID })}`;
  return `${body}.${sign("sha256", Buffer.from(body), { key: applePrivateKey()!, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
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
  // E-mail déjà prouvé par son propriétaire : un Discord relié avant cette preuve ne suffit pas à ouvrir le compte.
  return String(link.email).toLowerCase() === p.email.toLowerCase() ? kept : refused;
}
