"use client";
// Paramètres → Sécurité : relier Google ou Apple à son compte. Discord a déjà sa propre page.
import { useCallback, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { startGoogle } from "@/lib/google-login";
import { takeLoginError, useProviders, type Provider } from "./quick-login";
const here = "/?mobile=settings&settingsSection=security#profile";
/** L’écran peut se remonter juste après le retour : le message ne doit pas se perdre. */
let lastError = "";
export function LoginMethods() {
  const list = useProviders().filter((p) => p.id !== "discord");
  const [linked, setLinked] = useState<{ id: string; providerId: string }[] | null>(null), [busy, setBusy] = useState(""), [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await authClient.listAccounts().catch(() => null);
    if (r?.data) setLinked(r.data);
  }, []);
  useEffect(() => { void load(); lastError = takeLoginError() || lastError; if (lastError) setError(lastError); }, [load]);
  if (!list.length || !linked) return null;
  async function toggle(provider: Provider, on?: string) {
    setBusy(provider); setError(""); lastError = "";
    if (provider === "google" && !on) return startGoogle({ mode: "link", back: here, newUser: here, failed: here });
    const r = await (on
      ? authClient.unlinkAccount({ accountId: on })
      : authClient.linkSocial({ provider, callbackURL: here, errorCallbackURL: here })).catch(() => null);
    if (!r || r.error) setError(r?.error?.code === "FAILED_TO_UNLINK_LAST_ACCOUNT"
      ? "C’est ta seule façon d’entrer. Crée d’abord un mot de passe avec « Mot de passe oublié »."
      : r?.error?.code === "SESSION_NOT_FRESH" ? "Par sécurité, déconnecte-toi puis reconnecte-toi avant de faire ce changement." : "Le changement n’a pas abouti. Réessaie dans un instant.");
    else if (on) await load();
    if (on || !r || r.error) setBusy("");
  }
  return (
    <section className="verification-panel login-methods">
      <h2>Se connecter sans mot de passe</h2>
      <p>Relie un compte une fois, et tu pourras l’utiliser pour entrer sur Mentora.</p>
      <div className="ql-choices">
        {list.map((p) => { const on = linked.find((a) => a.providerId === p.id)?.id; return (
          <button key={p.id} type="button" className="ql-btn" disabled={!!busy} onClick={() => void toggle(p.id, on)}>{p.logo}{on ? `${p.name} est relié. Dissocier` : `Relier ${p.name}`}</button>
        ); })}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
