// Connexion avec Google sans clé secrète : Google renvoie une preuve d'identité signée, que le serveur vérifie avec les clés publiques de Google.
import { SITE_ORIGIN } from "./site";
/** Identifiant public de Mentora chez Google : il est visible dans l'adresse de connexion, ce n'est pas un secret. */
export const GOOGLE_CLIENT_ID = "933367704233-6ctgvsecfsnjjbltuoie2ltvq2shar0a.apps.googleusercontent.com";
/** Seule adresse de retour déclarée chez Google. */
export const googleReturn = `${SITE_ORIGIN}/connexion/google`;
const KEY = "mentora-google-login", MAX_AGE = 10 * 60_000;
export type GoogleFlow = { mode: "sign-in" | "link"; back: string; newUser: string; failed: string };
type Pending = GoogleFlow & { state: string; nonce: string; at: number };
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");

export function googleAddress(state: string, nonce: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: googleReturn, response_type: "id_token", scope: "openid email profile", prompt: "select_account", hl: "fr", state, nonce }).toString();
  return url.toString();
}
export function startGoogle(flow: GoogleFlow) {
  const state = random(), nonce = random();
  localStorage.setItem(KEY, JSON.stringify({ ...flow, state, nonce, at: Date.now() } satisfies Pending));
  location.assign(googleAddress(state, nonce));
}
/** Départ enregistré sur cet appareil : il ne sert qu'une fois. */
export function takeGoogleFlow(): Pending | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "null") as Pending | null;
    localStorage.removeItem(KEY);
    return p && Date.now() - p.at < MAX_AGE ? p : null;
  } catch { return null; }
}
/** Lit le retour de Google. Sans départ correspondant sur cet appareil, il est refusé : personne ne peut te connecter à son compte avec un lien. */
export function readGoogleReturn(hash: string, pending: { state: string } | null): { token?: string; error?: string } {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  if (!pending || !p.get("state") || p.get("state") !== pending.state) return { error: "expired" };
  if (p.get("error")) return { error: p.get("error")! };
  return p.get("id_token") ? { token: p.get("id_token")! } : { error: "expired" };
}
export function withError(address: string, code: string) {
  const url = new URL(address, SITE_ORIGIN);
  url.searchParams.set("error", code);
  return url.pathname + url.search + url.hash;
}
