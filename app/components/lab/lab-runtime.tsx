"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { useOwnerPreview } from "../owner-preview";
import { validationMessage } from "../ux2/ux2-runtime";
import { calm, labApi, labShake, labSound, useLab, type Receipt, type UndoItem } from "./lab-core";
import "./lab.css";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isField = (t: EventTarget | null): t is Field => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
const DELAY = 6000;
/* Raccourcis de l'appui long, par onglet */
const shortcuts: Record<string, [string, string][]> = {
  Accueil: [["Mes demandes", "/?mobile=requests#workspace"], ["Notifications", "/?mobile=notifications#workspace"]],
  Explorer: [["Prestations", "/?mobile=marketplace#workspace"], ["Profils enregistrés", "/?mobile=saved#workspace"]],
  Messages: [["Toutes les conversations", "/?mobile=messages#workspace"]],
  Portefeuille: [["Acheter des crédits", "/?mobile=credits#workspace"], ["Mon bilan du mois", "/bilan"]],
  Profil: [["Modifier mon profil", "/?mobile=edit#profile"]],
};
export function LabRuntime() {
  const lab = useLab(),
    owner = useOwnerPreview(),
    [on, setOn] = useState(false),
    router = useRouter(),
    path = usePathname();
  const [undo, setUndo] = useState<(UndoItem & { id: number }) | null>(null),
    [receipt, setReceipt] = useState<Receipt | null>(null),
    [hint, setHint] = useState<{ text: string; x: number; y: number; width: number } | null>(null),
    [menu, setMenu] = useState<{ items: [string, string][]; x: number; y: number } | null>(null),
    [alarm, setAlarm] = useState(0);
  const pending = useRef<{ item: UndoItem; timer: ReturnType<typeof setTimeout> } | null>(null);

  useEffect(() => setOn(true), []);

  // Compte principal : alertes des leurres.
  useEffect(() => {
    if (!lab || window.name === "mentora-demo") return;
    const check = () => void labApi<{ alarms: number }>("status").then((d) => setAlarm(d.alarms)).catch(() => {});
    check();
    const timer = setInterval(() => { if (document.visibilityState === "visible") check(); }, 120000);
    return () => clearInterval(timer);
  }, [lab, path]);

  // Une action attend 6 secondes avant de partir ; une nouvelle fait partir la précédente.
  const flush = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    setUndo(null);
    p.item.run();
  }, []);
  const cancel = () => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    setUndo(null);
    p.item.undo?.();
    labSound("undo");
  };
  useEffect(() => {
    if (!on) return;
    let seq = 0;
    const add = (e: Event) => {
      flush();
      const item = (e as CustomEvent<UndoItem>).detail;
      pending.current = { item, timer: setTimeout(flush, DELAY) };
      setUndo({ ...item, id: ++seq });
    };
    const paper = (e: Event) => { setReceipt((e as CustomEvent<Receipt>).detail); labSound("done"); };
    window.addEventListener("mentora-lab-undo", add);
    window.addEventListener("mentora-lab-receipt", paper);
    // On quitte la page avant les 6 secondes : l'action part tout de suite, et la requête survit à la fermeture.
    const leave = (e: Event) => {
      if (!pending.current || (e.type === "visibilitychange" && document.visibilityState !== "hidden")) return;
      const send = window.fetch;
      window.fetch = (input, init) => send(input, { ...init, keepalive: true });
      try { flush(); } finally { window.fetch = send; }
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", leave);
    return () => {
      window.removeEventListener("mentora-lab-undo", add);
      window.removeEventListener("mentora-lab-receipt", paper);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", leave);
      flush();
    };
  }, [on, flush]);

  // La coche apparaît sur le bouton « Copier » qu'on vient de toucher. Les fenêtres partent du bouton touché.
  useEffect(() => {
    if (!on) return;
    let last: HTMLElement | null = null;
    const down = (e: PointerEvent) => {
      last = (e.target as Element | null)?.closest?.<HTMLElement>("button,a,[role=button]") ?? null;
      document.documentElement.style.setProperty("--lab-x", `${e.clientX}px`);
      document.documentElement.style.setProperty("--lab-y", `${e.clientY}px`);
    };
    const clipboard = navigator.clipboard;
    const original = clipboard?.writeText;
    if (clipboard && original)
      clipboard.writeText = async function (text: string) {
        await original.call(clipboard, text);
        const el = last;
        if (!el?.isConnected) return;
        el.dataset.labCopied = "1";
        labSound("send");
        setTimeout(() => delete el.dataset.labCopied, 1600);
      };
    document.addEventListener("pointerdown", down, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      if (clipboard && original) clipboard.writeText = original;
    };
  }, [on]);

  // Vérification pendant la saisie, après une première sortie du champ. Le champ fautif tremble.
  useEffect(() => {
    if (!on) return;
    const visited = new WeakSet<Field>();
    const checked = (el: Field) =>
      !el.closest(".imsg-composer,.chat-composer,[role=search]") && !("labSkip" in el.dataset) && el.willValidate && !["checkbox", "radio", "file", "range", "search", "hidden"].includes(el.type) &&
      (el.required || el.type === "email" || el.type === "url" || ("minLength" in el && el.minLength > 0) || !!el.getAttribute("pattern") || el.hasAttribute("min") || el.hasAttribute("max"));
    const update = (el: Field) => {
      const text = el.validity.valid ? "" : validationMessage(el);
      el.dataset.labState = text ? "bad" : el.value ? "ok" : "";
      if (!text || document.activeElement !== el) return setHint(null);
      const r = el.getBoundingClientRect();
      setHint({ text, x: r.left, y: r.bottom + 6, width: r.width });
    };
    const out = (e: FocusEvent) => {
      if (!isField(e.target) || !checked(e.target)) return;
      if (e.target.value) { visited.add(e.target); update(e.target); }
      setHint(null);
    };
    const input = (e: Event) => { if (isField(e.target) && checked(e.target) && visited.has(e.target)) update(e.target); };
    const focus = (e: FocusEvent) => { if (isField(e.target) && visited.has(e.target)) update(e.target); };
    const invalid = (e: Event) => {
      if (!isField(e.target)) return;
      visited.add(e.target);
      if ("labState" in e.target.dataset || checked(e.target)) e.target.dataset.labState = "bad";
      labShake(e.target);
      labSound("error");
    };
    const scroll = () => setHint(null);
    document.addEventListener("focusout", out, true);
    document.addEventListener("focusin", focus, true);
    document.addEventListener("input", input, true);
    document.addEventListener("invalid", invalid, true);
    window.addEventListener("scroll", scroll, { passive: true, capture: true });
    return () => {
      document.removeEventListener("focusout", out, true);
      document.removeEventListener("focusin", focus, true);
      document.removeEventListener("input", input, true);
      document.removeEventListener("invalid", invalid, true);
      window.removeEventListener("scroll", scroll, { capture: true });
    };
  }, [on]);

  // La page suivante se prépare dès que le doigt ou la souris arrive sur un lien.
  useEffect(() => {
    if (!on) return;
    const done = new Set<string>();
    const prepare = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!a || a.origin !== location.origin || a.target === "_blank" || a.pathname.startsWith("/api") || done.has(a.pathname) || a.pathname === location.pathname) return;
      done.add(a.pathname);
      router.prefetch(a.pathname + a.search);
    };
    document.addEventListener("pointerover", prepare, { passive: true });
    document.addEventListener("touchstart", prepare, { passive: true });
    return () => {
      document.removeEventListener("pointerover", prepare);
      document.removeEventListener("touchstart", prepare);
    };
  }, [on, router]);

  // La barre rétrécit en descendant, revient en remontant ; appui long = raccourcis.
  useEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    let y = scrollY,
      timer: ReturnType<typeof setTimeout> | undefined,
      from: { x: number; y: number } | null = null,
      held = false;
    const scroll = () => {
      const d = scrollY - y;
      if (scrollY < 60) delete root.dataset.labDock;
      else if (d > 8) root.dataset.labDock = "small";
      else if (d < -8) delete root.dataset.labDock;
      if (Math.abs(d) > 8) y = scrollY;
    };
    const keyboard = () => {
      const v = window.visualViewport;
      root.style.setProperty("--lab-kb", `${v ? Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) : 0}px`);
    };
    const tab = (t: EventTarget | null) => (t as Element | null)?.closest?.<HTMLElement>(".premium-navigation > button, .mobile-app-dock > button") ?? null;
    const open = (el: HTMLElement) => {
      const label = Object.keys(shortcuts).find((k) => (el.getAttribute("aria-label") || el.textContent || "").includes(k));
      if (!label || window.name === "mentora-demo") return;
      const r = el.getBoundingClientRect();
      setMenu({ items: label === "Profil" && owner ? [...shortcuts[label], ["Ouvrir l’atelier", "/atelier"]] : shortcuts[label], x: Math.min(Math.max(r.left + r.width / 2, 120), innerWidth - 120), y: r.top > innerHeight / 2 ? r.top - 10 : r.bottom + 10 });
    };
    const down = (e: PointerEvent) => {
      const el = tab(e.target);
      held = false;
      if (!el) return;
      from = { x: e.clientX, y: e.clientY };
      timer = setTimeout(() => {
        held = true;
        navigator.vibrate?.(12);
        open(el);
      }, 480);
    };
    const stop = (e: PointerEvent) => { if (e.type !== "pointermove" || (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10)) clearTimeout(timer); };
    const click = (e: MouseEvent) => { if (held && tab(e.target)) { e.preventDefault(); e.stopPropagation(); held = false; } };
    // Clic droit sur ordinateur ; sur téléphone, l'appui long l'a déjà ouvert.
    const context = (e: Event) => {
      const el = tab(e.target);
      if (!el) return;
      e.preventDefault();
      if (!held) open(el);
    };
    window.addEventListener("scroll", scroll, { passive: true });
    window.visualViewport?.addEventListener("resize", keyboard);
    window.visualViewport?.addEventListener("scroll", keyboard);
    document.addEventListener("pointerdown", down, true);
    for (const t of ["pointerup", "pointermove", "pointercancel"] as const) document.addEventListener(t, stop, true);
    document.addEventListener("click", click, true);
    document.addEventListener("contextmenu", context, true);
    return () => {
      clearTimeout(timer);
      delete root.dataset.labDock;
      window.removeEventListener("scroll", scroll);
      window.visualViewport?.removeEventListener("resize", keyboard);
      window.visualViewport?.removeEventListener("scroll", keyboard);
      document.removeEventListener("pointerdown", down, true);
      for (const t of ["pointerup", "pointermove", "pointercancel"] as const) document.removeEventListener(t, stop, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("contextmenu", context, true);
    };
  }, [on, owner]);
  useEffect(() => {
    if (!menu && !receipt) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(null); setReceipt(null); } };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [menu, receipt]);

  // Une fenêtre modale rend le reste de la page inerte : les messages s'affichent alors dans la fenêtre.
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!on) return;
    const closed = () => redraw((n) => n + 1);
    document.addEventListener("close", closed, true);
    return () => document.removeEventListener("close", closed, true);
  }, [on]);
  // En essai (compte principal). Le lien d'évitement doit être le premier élément atteint au clavier.
  const [skip, setSkip] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!lab) return;
    const host = document.createElement("div");
    document.body.prepend(host);
    setSkip(host);
    return () => { host.remove(); setSkip(null); };
  }, [lab]);
  if (!on) return null;
  const layer = [...document.querySelectorAll("dialog:modal")].at(-1) ?? document.body;
  return createPortal(
    <>
      {skip && createPortal(
      <a
        className="lab-skip"
        href="#contenu"
        onClick={(e) => {
          e.preventDefault();
          const main = document.querySelector<HTMLElement>("main, .premium-content, #workspace-route");
          if (!main) return;
          main.tabIndex = -1;
          main.focus({ preventScroll: true });
          main.scrollIntoView({ block: "start", behavior: calm() ? "instant" : "smooth" });
        }}
      >
        Aller au contenu
      </a>,
        skip,
      )}
      {alarm > 0 && lab && path !== "/atelier/securite" && (
        <a className="lab-alarm" href="/atelier/securite">Alerte sécurité : {alarm} passage{alarm > 1 ? "s" : ""} sur un piège. Voir le détail</a>
      )}
      {undo && (
        <div className="lab-undo" role="status" key={undo.id}>
          <span>{undo.text}</span>
          <button type="button" onClick={cancel}>Annuler</button>
          <i aria-hidden="true" style={{ animationDuration: `${DELAY}ms` }} />
        </div>
      )}
      {hint && <div className="lab-hint" role="status" style={{ left: hint.x, top: hint.y, maxWidth: Math.max(220, hint.width) }}>{hint.text}</div>}
      {menu && (
        <div className="lab-scrim" onClick={() => setMenu(null)}>
          <div className="lab-shortcuts" role="menu" data-below={menu.y < innerHeight / 2 || undefined} style={{ left: menu.x, top: menu.y }}>
            {menu.items.map(([label, href]) => <a role="menuitem" key={href} href={href}>{label}</a>)}
          </div>
        </div>
      )}
      {receipt && (
        <div className="lab-scrim lab-receipt-scrim" onClick={(e) => { if (e.target === e.currentTarget) setReceipt(null); }}>
          <section className="lab-receipt" role="dialog" aria-modal="true" aria-label={receipt.title}>
            <header><b>mentora.</b><span>{new Date().toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}</span></header>
            <h2>{receipt.title}</h2>
            <dl>{receipt.lines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            <p className="lab-receipt-total"><span>{receipt.total[0]}</span><strong>{receipt.total[1]}</strong></p>
            <span className="lab-stamp" aria-hidden="true">{receipt.stamp}</span>
            <button type="button" autoFocus onClick={() => setReceipt(null)}>Fermer le reçu</button>
          </section>
        </div>
      )}
    </>,
    layer,
  );
}
