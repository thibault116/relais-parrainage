"use client";
// Connexion sans mot de passe : Discord, Google (si le serveur a leurs clés) ou un code reçu par e-mail.
import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, Mail } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { DiscordLogo } from "./discord-logo";
import "./quick-login.css";
type Provider = "discord" | "google";
const errors: Record<string, string> = {
  account_not_linked: "Un compte Mentora existe déjà avec cet e-mail. Entre une première fois avec un code par e-mail, et ce bouton marchera ensuite.",
  email_not_found: "Impossible d’ouvrir un compte avec ce Discord. Utilise un code par e-mail, puis relie ton Discord dans Paramètres.",
  access_denied: "Connexion annulée.",
};
/** Message laissé dans l'adresse par un retour raté de Discord ou Google. */
export function takeLoginError() {
  const url = new URL(location.href), code = url.searchParams.get("error");
  if (!code) return "";
  url.searchParams.delete("error"); url.searchParams.delete("error_description");
  history.replaceState({}, "", url);
  return errors[code] || "La connexion n’a pas abouti. Réessaie ou utilise un code par e-mail.";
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
export function QuickLogin({ back, newUser = back, failed, onSuccess, initialError = "" }: {
  /** Où revenir après Discord ou Google : membre connu, nouveau compte, échec. */
  back: string; newUser?: string; failed: string;
  onSuccess: () => void | Promise<void>;
  initialError?: string;
}) {
  const [ready, setReady] = useState<Record<Provider, boolean>>({ discord: false, google: false }),
    [step, setStep] = useState<"choice" | "email" | "code">("choice"),
    [email, setEmail] = useState(""), [code, setCode] = useState(""),
    [busy, setBusy] = useState(""), [error, setError] = useState(initialError);
  useEffect(() => { setError(initialError); }, [initialError]);
  useEffect(() => {
    let live = true;
    void fetch("/api/connexion", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && live) setReady(d); }).catch(() => {});
    return () => { live = false; };
  }, []);
  async function social(provider: Provider) {
    setBusy(provider); setError("");
    const r = await authClient.signIn.social({ provider, callbackURL: back, newUserCallbackURL: newUser, errorCallbackURL: failed }).catch(() => null);
    if (!r || r.error) { setBusy(""); setError("Connexion indisponible pour le moment. Réessaie ou utilise un code par e-mail."); }
  }
  async function send() {
    setBusy("send"); setError("");
    const r = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: "sign-in" }).catch(() => null);
    setBusy("");
    if (!r || r.error) return setError(r?.error?.status === 429 ? "Trop d’essais. Patiente une minute." : "Le code n’a pas pu partir. Vérifie ton adresse et réessaie.");
    setCode(""); setStep("code");
  }
  async function check() {
    setBusy("code"); setError("");
    const r = await authClient.signIn.emailOtp({ email: email.trim(), otp: code }).catch(() => null);
    if (!r || r.error) {
      setBusy("");
      return setError(r?.error?.status === 429 ? "Trop d’essais. Patiente une minute." : "Ce code n’est pas bon ou il a expiré. Vérifie-le ou demande-en un autre.");
    }
    try { await onSuccess(); } finally { setBusy(""); }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); if (!busy) void (step === "email" ? send() : check()); };
  return (
    <div className="ql">
      {step === "choice" ? (
        <div className="ql-choices">
          {ready.discord && <button type="button" className="ql-btn ql-discord" disabled={!!busy} onClick={() => void social("discord")}>{busy === "discord" ? <LoaderCircle className="spin" size={20} /> : <DiscordLogo size={20} />}Continuer avec Discord</button>}
          {ready.google && <button type="button" className="ql-btn" disabled={!!busy} onClick={() => void social("google")}>{busy === "google" ? <LoaderCircle className="spin" size={20} /> : <GoogleLogo />}Continuer avec Google</button>}
          <button type="button" className="ql-btn" disabled={!!busy} onClick={() => { setError(""); setStep("email"); }}><Mail size={20} />Recevoir un code par e-mail</button>
        </div>
      ) : (
        <form onSubmit={submit} className="ql-form">
          {step === "email" ? (
            <label>Adresse e-mail<input type="email" autoComplete="email" required maxLength={254} autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          ) : (
            <label>Le code envoyé à {email.trim()}
              <input className="ql-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />
            </label>
          )}
          <button className="btn full" disabled={!!busy}>{busy ? <LoaderCircle className="spin" size={18} /> : step === "email" ? "Envoyer le code" : "Me connecter"}</button>
          <small>{step === "email"
            ? "Déjà membre avec un mot de passe ? La première fois, le code le remplace, par sécurité. Tu pourras en choisir un nouveau avec « Mot de passe oublié »."
            : "Il est valable 10 minutes. Regarde aussi dans tes indésirables."}</small>
          <p className="ql-links">
            {step === "code" && <button type="button" disabled={!!busy} onClick={() => void send()}>Renvoyer un code</button>}
            <button type="button" disabled={!!busy} onClick={() => { setError(""); setStep(step === "code" ? "email" : "choice"); }}>{step === "code" ? "Changer d’adresse" : "Retour"}</button>
          </p>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {step === "choice" && <p className="ql-or"><span>ou avec un mot de passe</span></p>}
    </div>
  );
}
