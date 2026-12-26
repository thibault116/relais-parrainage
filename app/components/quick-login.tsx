"use client";
// Connexion sans mot de passe : Discord, Google ou Apple, chacun affiché seulement si le serveur a ses clés.
import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { startGoogle } from "@/lib/google-login";
import { DiscordLogo } from "./discord-logo";
import "./quick-login.css";
export type Provider = "discord" | "google" | "apple";
const errors: Record<string, string> = {
  account_not_linked: "Un compte Mentora existe déjà avec cet e-mail. Connecte-toi avec ton mot de passe, puis relie l’autre connexion dans Paramètres.",
  email_not_found: "Nous n’avons pas reçu d’e-mail vérifié. Connecte-toi avec ton mot de passe, puis relie ce compte dans Paramètres.",
  expired: "La connexion a pris trop de temps. Réessaie.",
  access_denied: "Connexion annulée.",
  user_cancelled_authorize: "Connexion annulée.",
  SOCIAL_ACCOUNT_ALREADY_LINKED: "Ce compte ouvre déjà un autre compte Mentora.",
  account_already_linked_to_different_user: "Ce compte ouvre déjà un autre compte Mentora.",
};
/** Message laissé dans l'adresse par un retour raté de Discord, Google ou Apple. */
export function takeLoginError() {
  const url = new URL(location.href), code = url.searchParams.get("error");
  if (!code) return "";
  url.searchParams.delete("error"); url.searchParams.delete("error_description");
  history.replaceState({}, "", url);
  return errors[code] || "La connexion n’a pas abouti. Réessaie ou utilise ton mot de passe.";
}
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z" />
      <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}
function AppleLogo() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
      <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}
export const providers: { id: Provider; name: string; logo: React.ReactNode }[] = [
  { id: "discord", name: "Discord", logo: <DiscordLogo size={20} /> },
  { id: "google", name: "Google", logo: <GoogleLogo /> },
  { id: "apple", name: "Apple", logo: <AppleLogo /> },
];
export function useProviders() {
  const [ready, setReady] = useState<Partial<Record<Provider, boolean>>>({});
  useEffect(() => {
    let live = true;
    void fetch("/api/connexion", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && live) setReady(d); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return providers.filter((p) => ready[p.id]);
}
export function QuickLogin({ back, newUser = back, failed, initialError = "" }: {
  /** Où revenir : membre connu, nouveau compte, échec. */
  back: string; newUser?: string; failed: string; initialError?: string;
}) {
  const list = useProviders(), [busy, setBusy] = useState(""), [error, setError] = useState(initialError);
  useEffect(() => { setError(initialError); }, [initialError]);
  // Retour arrière depuis Google : la page revient telle quelle, on réactive les boutons.
  useEffect(() => { const wake = () => setBusy(""); addEventListener("pageshow", wake); return () => removeEventListener("pageshow", wake); }, []);
  async function social(provider: Provider) {
    setBusy(provider); setError("");
    if (provider === "google") return startGoogle({ mode: "sign-in", back, newUser, failed });
    const r = await authClient.signIn.social({ provider, callbackURL: back, newUserCallbackURL: newUser, errorCallbackURL: failed }).catch(() => null);
    if (!r || r.error) { setBusy(""); setError("Connexion indisponible pour le moment. Réessaie ou utilise ton mot de passe."); }
  }
  if (!list.length && !error) return null;
  return (
    <div className="ql">
      <div className="ql-choices">
        {list.map((p) => <button key={p.id} type="button" className={`ql-btn ql-${p.id}`} disabled={!!busy} onClick={() => void social(p.id)}>{busy === p.id ? <LoaderCircle className="spin" size={20} /> : p.logo}Continuer avec {p.name}</button>)}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {list.length > 0 && <p className="ql-or"><span>ou avec un mot de passe</span></p>}
    </div>
  );
}
