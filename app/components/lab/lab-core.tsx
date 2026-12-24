"use client";
// Atelier : nouveautés réservées au compte administrateur principal. Rien ici ne s'active chez les membres.
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { Archive, Eye, EyeOff } from "lucide-react";
import { useOwnerPreview } from "../owner-preview";
import { ownerDevice } from "../ux2/ux2-core";

const OFF_KEY = "mentora-lab-off",
  SOUND_KEY = "mentora-lab-sound",
  CHANGE = "mentora-lab-change";
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
export function setLabPreference(key: "off" | "sound", on: boolean) {
  try {
    localStorage.setItem(key === "off" ? OFF_KEY : SOUND_KEY, on ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(CHANGE));
}
export const labSoundOn = () => read(SOUND_KEY) !== "0";
function useActive(allowed: () => boolean, owner: boolean) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(allowed() && read(OFF_KEY) !== "1");
    sync();
    window.addEventListener(CHANGE, sync);
    return () => window.removeEventListener(CHANGE, sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner]);
  return on;
}
/** Compte principal connecté, hors aperçu de rôle, version « nouvelle ». */
export function useLab() {
  const owner = useOwnerPreview();
  return useActive(() => owner, owner);
}
/** Appareil du compte principal, même déconnecté (écrans de connexion et d'inscription). */
export function useLabDevice() {
  const owner = useOwnerPreview();
  return useActive(() => owner || ownerDevice(), owner);
}
export const labActive = () => typeof document !== "undefined" && document.documentElement.dataset.lab === "on";
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.reduceMotion === "true";

export async function labApi<T = Record<string, unknown>>(view: string, body?: unknown): Promise<T> {
  const r = await fetch(`/api/admin/lab${body ? "" : `?view=${view}`}`, body ? { method: "POST", headers: body instanceof FormData ? undefined : { "Content-Type": "application/json" }, body: body instanceof FormData ? body : JSON.stringify(body) } : { cache: "no-store" });
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Action impossible.");
  return d as T;
}

/* 22. Sons discrets, fabriqués sur place (aucun fichier à charger) */
let audio: AudioContext | undefined;
const tunes = { send: [[660, 0], [880, 0.06]], done: [[523, 0], [659, 0.08], [784, 0.16]], undo: [[520, 0], [390, 0.07]], error: [[220, 0]] } as const;
export function labSound(name: keyof typeof tunes) {
  if (!labActive() || !labSoundOn()) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    for (const [frequency, delay] of tunes[name]) {
      const at = audio.currentTime + delay,
        o = audio.createOscillator(),
        g = audio.createGain();
      o.type = "sine";
      o.frequency.value = frequency;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.045, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      o.connect(g).connect(audio.destination);
      o.start(at);
      o.stop(at + 0.18);
    }
  } catch {}
}

/* 34. Annuler plutôt que confirmer */
export type UndoItem = { text: string; run: () => void; undo?: () => void };
export const labUndo = (item: UndoItem) => window.dispatchEvent(new CustomEvent("mentora-lab-undo", { detail: item }));
/** Compte principal : l'action part dans 6 s, avec « Annuler ». Ailleurs : la question habituelle. */
export function confirmOrUndo(question: string, item: UndoItem) {
  if (labActive()) labUndo(item);
  else if (window.confirm(question)) item.run();
  else item.undo?.();
}

/* 13. Reçu animé */
export type Receipt = { title: string; lines: [string, string][]; total: [string, string]; stamp: string };
export const labReceipt = (receipt: Receipt) => window.dispatchEvent(new CustomEvent("mentora-lab-receipt", { detail: receipt }));

/* 38. Champ qui tremble */
export function labShake(el: Element | null | undefined) {
  if (!el || !labActive() || calm()) return;
  el.animate([0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 280, easing: "ease-out" });
}

/* 37. La carte s'agrandit en page, puis y retourne */
const inset = (r: DOMRect) => `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round 20px)`;
export function labExpand(el: HTMLElement | null, from: DOMRect | null) {
  if (!el || !from || !labActive() || calm()) return;
  const own = el.getBoundingClientRect();
  const local = new DOMRect(from.x - own.x, from.y - own.y, from.width, from.height);
  const clip = `inset(${Math.max(0, local.top)}px ${Math.max(0, own.width - local.right)}px ${Math.max(0, own.height - local.bottom)}px ${Math.max(0, local.left)}px round 20px)`;
  el.animate([{ clipPath: clip, opacity: 0.6 }, { clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.22,1,.36,1)" });
}
export async function labCollapse(el: HTMLElement | null, to: DOMRect | null) {
  if (!el || !to || !labActive() || calm()) return;
  const own = el.getBoundingClientRect();
  if (own.x || own.y) {
    await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 }).finished.catch(() => {});
    return;
  }
  await el.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 }, { clipPath: inset(to), opacity: 0.2 }], { duration: 190, easing: "ease-in" }).finished.catch(() => {});
}

/* 38. Chiffres du solde qui défilent */
export function RollingNumber({ value }: { value: number }) {
  const lab = useLab();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    let start = from.current;
    // Première ouverture de la session : on part du dernier solde vu sur cet appareil.
    try {
      const seen = sessionStorage.getItem("mentora-lab-balance");
      if (start === value) start = seen === null ? 0 : Number(seen);
      sessionStorage.setItem("mentora-lab-balance", String(value));
    } catch {}
    from.current = value;
    if (!lab || calm() || start === value) return setShown(value);
    let frame = 0;
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / 700);
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, lab]);
  return (
    <>
      <span aria-hidden="true" style={{ fontVariantNumeric: "tabular-nums" }}>{(lab ? shown : value).toLocaleString("fr-FR")}</span>
      <span className="lab-sr">{value.toLocaleString("fr-FR")}</span>
    </>
  );
}

/* 17. Appui maintenu pour une action risquée */
export function HoldButton({ onHold, children, className = "", hold = "Maintiens pour confirmer", ...rest }: { onHold: () => void; children: ReactNode; hold?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  const lab = useLab();
  const [state, setState] = useState<"" | "holding" | "hint">("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!lab) return <button {...rest} className={className} onClick={onHold}>{children}</button>;
  const start = () => {
    if (rest.disabled) return;
    clearTimeout(timer.current);
    setState("holding");
    timer.current = setTimeout(() => {
      setState("");
      navigator.vibrate?.(20);
      onHold();
    }, 900);
  };
  const stop = () => {
    if (state !== "holding") return;
    clearTimeout(timer.current);
    setState("hint");
    timer.current = setTimeout(() => setState(""), 1800);
  };
  return (
    <button
      {...rest}
      type="button"
      className={`${className} lab-hold ${state}`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") stop(); }}
    >
      {children}
      {state && <span className="lab-hold-label" role="status">{hold}</span>}
    </button>
  );
}

/* 2. Mot de passe : œil, règle en direct, mots de passe piratés refusés */
async function leaked(password: string) {
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password)))].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  const r = await fetch(`/api/pwned?prefix=${hash.slice(0, 5)}`);
  if (!r.ok) return null;
  const line = (await r.text()).split("\n").find((l) => l.startsWith(hash.slice(5)));
  return Number(line?.split(":")[1] || 0) > 0;
}
export function PasswordInput({ fresh = false, force = false, ...props }: { fresh?: boolean; force?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const device = useLabDevice(),
    lab = device || force;
  const [shown, setShown] = useState(false),
    [value, setValue] = useState(""),
    [bad, setBad] = useState<boolean | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!lab || !fresh) return;
    setBad(null);
    const el = input.current;
    if (el) delete el.dataset.keepValidity;
    el?.setCustomValidity("");
    if (value.length < 12) return;
    let live = true;
    const timer = setTimeout(() => {
      void leaked(value).catch(() => null).then((found) => {
        if (!live) return;
        setBad(found);
        if (found && el) {
          el.dataset.keepValidity = "1";
          el.setCustomValidity("Ce mot de passe a déjà fuité sur un autre site. Choisis-en un autre.");
        }
      });
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [value, lab, fresh]);
  if (!lab) return <input {...props} type="password" />;
  const long = value.length >= 12;
  return (
    <span className="lab-password">
      <span className="lab-password-field">
        <input aria-label="Mot de passe" {...props} ref={input} type={shown ? "text" : "password"} autoCapitalize="none" spellCheck={false} data-lab-skip="" onChange={(e) => { setValue(e.target.value); props.onChange?.(e); }} />
        <button type="button" aria-label={shown ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </span>
      {fresh && value && (
        <span className="lab-rules" role="status">
          <span data-ok={long}>{long ? "12 caractères, c’est bon" : `Encore ${12 - value.length} caractère${12 - value.length > 1 ? "s" : ""}`}</span>
          {long && <span data-ok={bad === false} data-bad={bad === true}>{bad === null ? "Vérification des fuites connues…" : bad ? "Déjà piraté ailleurs : choisis-en un autre" : "Absent des fuites connues"}</span>}
        </span>
      )}
    </span>
  );
}

/* 39. Glisser une conversation pour l'archiver */
export function SwipeRow({ children, archived, onArchive }: { children: ReactNode; archived: boolean; onArchive: () => void }) {
  const box = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number; dx: number; on: boolean } | null>(null);
  const move = (dx: number) => {
    const el = box.current?.querySelector<HTMLElement>(".lab-swipe-content");
    if (el) el.style.transform = dx ? `translateX(${dx}px)` : "";
    box.current?.toggleAttribute("data-armed", dx < -90);
  };
  return (
    <div
      ref={box}
      className="lab-swipe"
      onPointerDown={(e) => { if (e.button === 0) drag.current = { x: e.clientX, y: e.clientY, dx: 0, on: false }; }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.x;
        if (!d.on && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.clientY - d.y)) {
          d.on = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (d.on) move((d.dx = Math.max(-150, Math.min(0, dx))));
      }}
      onPointerUp={() => {
        const d = drag.current;
        if (d?.on && d.dx < -90) onArchive();
        move(0);
        setTimeout(() => (drag.current = null), 0);
      }}
      onPointerCancel={() => { drag.current = null; move(0); }}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => { if (drag.current?.on) { e.preventDefault(); e.stopPropagation(); } }}
    >
      <span className="lab-swipe-back" aria-hidden="true"><Archive size={19} />{archived ? "Ressortir" : "Archiver"}</span>
      <div className="lab-swipe-content">{children}</div>
      <button type="button" className="lab-swipe-button" aria-label={archived ? "Ressortir la conversation" : "Archiver la conversation"} title={archived ? "Ressortir" : "Archiver"} onClick={onArchive}><Archive size={17} /></button>
    </div>
  );
}

/* 36. Bouton avec un verbe précis */
export function LabWord({ plain, precise }: { plain: string; precise: string }) {
  return <>{useLab() ? precise : plain}</>;
}

/* 16. Photo envoyée dès sa sélection */
const staged = new WeakMap<File, Promise<string | null>>();
export function labStage(file: File) {
  if (!labActive()) return;
  const form = new FormData();
  form.set("file", file);
  staged.set(file, labApi<{ id: string }>("", form).then((d) => d.id).catch(() => null));
}
/** Identifiant de la photo déjà envoyée, une seule fois (un nouvel essai renvoie le fichier). */
export async function labStaged(file: File) {
  const id = await (staged.get(file) ?? null);
  staged.delete(file);
  return id;
}

/* 39. Notifications empilées par sujet */
export function LabStack({ title, count, children }: { title: string; count: number; children: ReactNode[] }) {
  const [open, setOpen] = useState(false);
  if (count < 2) return <>{children}</>;
  return (
    <div className="lab-stack" data-open={open || undefined}>
      {open ? children : children[0]}
      <button type="button" className="lab-stack-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Replier" : `Voir les ${count} notifications « ${title} »`}
      </button>
    </div>
  );
}
