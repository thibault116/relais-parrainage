"use client";
// Retour de Google : la preuve d'identité quitte tout de suite l'adresse, puis le serveur la vérifie.
import { useEffect } from "react";
import { LoaderCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { readGoogleReturn, takeGoogleFlow, withError } from "@/lib/google-login";
import "./quick-login.css";
let started = false;
async function finish() {
  const flow = takeGoogleFlow(), { token, error } = readGoogleReturn(location.hash, flow);
  history.replaceState({}, "", location.pathname);
  const failed = flow?.failed || "/?connexion=1";
  if (!flow || !token) return withError(failed, error || "expired");
  const idToken = { token, nonce: flow.nonce };
  if (flow.mode === "link") {
    const r = await authClient.linkSocial({ provider: "google", idToken, callbackURL: flow.back }).catch(() => null);
    return r && !r.error ? flow.back : withError(failed, r?.error?.code || "unavailable");
  }
  const r = await authClient.signIn.social({ provider: "google", idToken }).catch(() => null);
  if (!r || r.error) return withError(failed, r?.error?.message === "account not linked" ? "account_not_linked" : r?.error?.code || "unavailable");
  const user = r.data && "user" in r.data ? (r.data.user as { createdAt?: string | Date } | undefined) : undefined;
  return user?.createdAt && Date.now() - new Date(user.createdAt).getTime() < 60_000 ? flow.newUser : flow.back;
}
export function GoogleReturn() {
  useEffect(() => {
    if (started) return;
    started = true;
    void finish().then((to) => location.replace(to));
  }, []);
  return <main className="ql-return" role="status"><LoaderCircle className="spin" size={28} /><p>On ouvre ton compte Mentora…</p></main>;
}
