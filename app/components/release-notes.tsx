"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Sparkles } from "lucide-react";
import { memberRelease, retiredMemberReleaseIds } from "@/lib/member-release";
import { useInApp } from "./pepite/bino-config";
import { useBino } from "./pepite/bino-gate";
import { t } from "./language";
const BinoSalut = dynamic(() => import("./pepite/bino-salut").then((m) => m.BinoSalut), { ssr: false });
const storageKey = "mentora-member-release";
/** Les comptes qui connaissent déjà Bino sur cet appareil : on ne redemande pas au serveur. */
const knownKey = "mentora-bino-connu";
const knows = (id: string) => { try { return (localStorage.getItem(knownKey) || "").split(",").includes(id); } catch { return false; } };
const remember = (id: string) => { try { if (!knows(id)) localStorage.setItem(knownKey, [...(localStorage.getItem(knownKey) || "").split(",").filter(Boolean).slice(-4), id].join(",")); } catch { /* Optional storage. */ } };
function releaseSeen() {
  try {
    const stored = localStorage.getItem(storageKey) || "";
    if (retiredMemberReleaseIds.includes(stored)) localStorage.setItem(storageKey, memberRelease.id);
    return stored === memberRelease.id || retiredMemberReleaseIds.includes(stored);
  } catch {
    return false;
  }
}
/** Une seule fenêtre : Bino se présente d'abord, une fois par compte, puis les nouveautés. */
export function ReleaseNotes() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user.id, inApp = useInApp(), bino = useBino(!!userId && inApp);
  const [met, setMet] = useState<{ id: string; known: boolean } | null>(null),
    [step, setStep] = useState<"salut" | "notes" | null>(null);
  useEffect(() => {
    if (!userId || !inApp || !bino) return;
    if (knows(userId)) return setMet({ id: userId, known: true });
    let live = true;
    void fetch("/api/bino/connu", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { known: true }))
      .catch(() => ({ known: true }))
      .then((d) => { if (d.known === true && live) setMet({ id: userId, known: true }); else if (live) setMet({ id: userId, known: false }); });
    return () => { live = false; };
  }, [userId, inApp, bino]);
  useEffect(() => {
    if (isPending || !userId) return setStep(null);
    // Pendant l’inscription, rien ne coupe le questionnaire (le compte peut s’ouvrir avant, avec Discord par exemple).
    if (location.pathname.startsWith("/inscription")) return;
    // Dans l'app, on attend de savoir si Bino doit se présenter avant d'ouvrir quoi que ce soit.
    if (inApp && (bino === undefined || (bino && met?.id !== userId))) return;
    const next = inApp && bino && met?.known === false ? "salut" : releaseSeen() ? null : "notes";
    // L'espace membre met un instant à s'ouvrir : sans cette attente, les nouveautés passeraient avant Bino.
    if (!inApp && location.pathname === "/") {
      const late = setTimeout(() => setStep((s) => s ?? next), 6000);
      return () => clearTimeout(late);
    }
    setStep((s) => (s === "notes" && next === "salut" ? s : next));
  }, [isPending, userId, inApp, bino, met]);
  useEffect(() => {
    const d = dialog.current;
    if (!step) d?.close();
    else if (d && !d.open) d.showModal();
  }, [step]);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue === memberRelease.id) setStep((s) => (s === "notes" ? null : s));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const greeted = useCallback(() => {
    if (!userId) return;
    remember(userId);
    void fetch("/api/bino/connu", { method: "POST" }).catch(() => {});
    setMet({ id: userId, known: true });
  }, [userId]);
  function acknowledge() {
    try {
      localStorage.setItem(storageKey, memberRelease.id);
    } catch {
      /* Still allow access. */
    }
    setStep(inApp && bino && met?.known === false ? "salut" : null);
  }
  return (
    <dialog
      ref={dialog}
      className="release-notes"
      aria-labelledby="release-title"
      onCancel={(e) => e.preventDefault()}
    >
      {step === "salut" ? <BinoSalut titleId="release-title" onDone={greeted} /> : <>
      <Sparkles size={28} aria-hidden="true" />
      <h2 id="release-title">{t(memberRelease.title)}</h2>
      <ul>
        {memberRelease.notes.map((note) => (
          <li key={note}>{t(note)}</li>
        ))}
      </ul>
      <a href={memberRelease.guideUrl} onClick={acknowledge}>
        {t(memberRelease.guideLabel)}
      </a>
      <button type="button" className="btn" onClick={acknowledge} autoFocus>
        {t("C’est noté")}
      </button>
      </>}
    </dialog>
  );
}
