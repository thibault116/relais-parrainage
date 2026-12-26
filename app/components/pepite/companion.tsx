"use client";
// Bino dans l’app : on le déplace, on le lance, on le range au bord, et on lui parle.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp, PanelRightClose, RotateCcw, X } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { answer, ask, learn, question, starters, type Reply, type Role } from "@/lib/pepite/brain";
import { defaultConfig, moments, pick, type Moment } from "@/lib/pepite/config";
import type { ClipName } from "@/lib/pepite/motion";
import { calm } from "../lab/lab-core";
import { useOwnerPreview } from "../owner-preview";
import { Bino, type Push } from "./pepite";
import { Flaque } from "./flaque";
import { bonnet } from "@/lib/pepite/noel";
import { PLAY, useBinoConfig, useInApp, type Play } from "./bino-config";
import "./pepite.css";

export const pepiteKey = "mentora-pepite";
const CHAT = "mentora-pepite-chat";
type Edge = "left" | "right";
/** `side` : rangé à la main, à moitié caché. `rest` : oublié depuis un moment, il s’est mis sur le côté tout seul. */
type Saved = { rx: number; ry: number; side?: Edge; rest?: Edge; off?: boolean };
type Line = { key: number; me?: string; reply?: Reply };
const read = <T,>(store: "localStorage" | "sessionStorage", key: string): T | null => { try { return JSON.parse(window[store].getItem(key) || "null") as T | null; } catch { return null; } };
const write = (store: "localStorage" | "sessionStorage", key: string, value: unknown) => { try { window[store].setItem(key, JSON.stringify(value)); } catch {} };
/** Vitesse maximale d'un lancer, en pixels par 1/60 s. */
const FAST = 38;
/** Le mal de ventre : ce que rapporte chaque aller-retour, ce qui passe par seconde, et les trois paliers. */
const SICK = { turn: 7, calm: 9, dizzy: 24, belly: 62, out: 120 };
/** Sans qu’on le touche pendant ce temps, il se range au bord. */
const REST = 30000;
/** Il ne parle pas de lui-même plus souvent que ça. */
const SOFT = 40000;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function PepiteCompanion() {
  const { data: session } = authClient.useSession();
  const owner = useOwnerPreview(), config = useBinoConfig(true), conf = useRef(defaultConfig);
  const path = usePathname(), inApp = useInApp();
  // Pas de Bino sur la page d'accueil du site, celle des visiteurs. Dans l'app, il est partout.
  // Ni pendant l'inscription : il se présente une fois le compte prêt.
  const home0 = (path === "/" && !inApp) || !!path?.startsWith("/inscription");
  const [open, setOpen] = useState(false),
    [mood, setMood] = useState<ClipName>("idle"),
    [side, setSide] = useState<"left" | "right" | undefined>(),
    [rest, setRest] = useState<Edge | undefined>(),
    [near, setNear] = useState<"left" | "right">("right"),
    [off, setOff] = useState(true),
    [lines, setLines] = useState<Line[]>([]),
    [first, setFirst] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [draft, setDraft] = useState(""),
    [bulle, setBulle] = useState<{ key: number; text: string } | null>(null),
    [flaque, setFlaque] = useState<{ key: number; x: number; y: number } | null>(null);
  const body = useRef<HTMLButtonElement>(null), panel = useRef<HTMLElement>(null), log = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const at = useRef({ x: 0, y: 0, vx: 0, vy: 0 }), saved = useRef<Saved>({ rx: 1, ry: 1 }), push = useRef<Push>({ rot: 0, squash: 0 });
  const raf = useRef(0), revert = useRef<ReturnType<typeof setTimeout>>(undefined), thinking = useRef<ReturnType<typeof setTimeout>>(undefined), role = useRef<Role>("beginner"), opened = useRef(false), seq = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number; moved: boolean; t: number } | null>(null), dragged = useRef(false), talked = useRef(false), hovering = useRef(false), moving = useRef(false);

  const bubble = useRef<HTMLDivElement>(null), box = useRef({ w: 0, h: 0 }), quiet = useRef<ReturnType<typeof setTimeout>>(undefined), next = useRef<ReturnType<typeof setTimeout>>(undefined), said = useRef({ text: "", at: -SOFT, idle: -1e9 });
  const sick = useRef({ score: 0, t: 0, level: 0, ways: [0, 0], ends: [0, 0], out: false }), flying = useRef(false);
  const hits = useRef({ n: 0, at: -1e9 }), opening = useRef<ReturnType<typeof setTimeout>>(undefined), jet = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hidden = off || home0 || !config?.on;
  useEffect(() => { if (config) { conf.current = config; learn(config.answers, config.edited, config.off); } }, [config]);

  /** Joue une humeur, puis revient au calme. */
  const play = useCallback((name: ClipName, ms = 0) => {
    clearTimeout(revert.current);
    setMood(name);
    if (ms) revert.current = setTimeout(() => setMood("idle"), ms);
  }, []);
  // Caché dans une conversation, il mesure 0 : on garde alors sa taille prévue.
  const size = () => ({ w: body.current?.offsetWidth || (innerWidth > 900 ? 96 : 80), h: body.current?.offsetHeight || (innerWidth > 900 ? 86 : 72) });
  /** La bulle le suit, reste dans l'écran et passe dessous s'il est tout en haut. */
  const place = useCallback(() => {
    const b = bubble.current;
    if (!b) return;
    const { w, h } = size(), p = at.current, mid = p.x + w / 2, x = clamp(mid - box.current.w / 2, 8, Math.max(8, innerWidth - box.current.w - 8)), gap = bonnet() ? 24 : 12, below = p.y - box.current.h - gap < 8;
    b.style.transform = `translate3d(${x.toFixed(1)}px,${(below ? p.y + h + 12 : p.y - box.current.h - gap).toFixed(1)}px,0)`;
    b.style.setProperty("--tail", `${clamp(mid - x, 20, box.current.w - 20).toFixed(1)}px`);
    b.toggleAttribute("data-below", below);
  }, []);
  const put = useCallback((x: number, y: number) => {
    at.current.x = x; at.current.y = y;
    if (body.current) body.current.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    place();
  }, [place]);
  useLayoutEffect(() => {
    if (!bulle || !bubble.current) return;
    box.current = { w: bubble.current.offsetWidth, h: bubble.current.offsetHeight };
    place();
  }, [bulle, place]);
  const hush = useCallback(() => { clearTimeout(quiet.current); clearTimeout(next.current); setBulle(null); }, []);
  /** Dit une phrase dans sa bulle, sans ouvrir la discussion. Rend vrai s'il a parlé. */
  const say = useCallback((moment: Moment, exact?: string) => {
    const c = conf.current, t = performance.now(), el = document.activeElement;
    if (!exact && !c.talk) return false;
    if (opened.current || document.hidden) return false;
    if (!exact && moments[moment].soft && (t - said.current.at < SOFT || el?.matches("input, textarea, select, [contenteditable='true']") || document.querySelector("dialog[open], [aria-modal='true']"))) return false;
    const text = exact || pick(moment, c, said.current.text);
    if (!text) return false;
    said.current = { ...said.current, text, at: t };
    clearTimeout(quiet.current);
    setBulle({ key: seq.current++, text });
    quiet.current = setTimeout(() => setBulle(null), clamp(1500 + text.length * 60, 2400, 6500));
    return true;
  }, []);
  /** Place libre : on laisse la barre du bas du téléphone dégagée. */
  const room = useCallback(() => {
    const { w, h } = size(), dock = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--premium-dock-height")) || 0;
    return { w, h, right: innerWidth - w - 8, bottom: innerHeight - h - 10 - dock };
  }, []);
  /** Où il se tient quand la discussion est fermée. */
  const home = useCallback(() => {
    const r = room(), s = saved.current;
    const edge = s.rest ?? s.side, out = s.rest ? 0.6 : 0.5;
    if (edge) return { x: edge === "left" ? -r.w * out : innerWidth - r.w * (1 - out), y: clamp(s.ry * r.bottom, 60, r.bottom) };
    return { x: clamp(s.rx * r.right, 8, r.right), y: clamp(s.ry * r.bottom, 60, r.bottom) };
  }, [room]);
  /** Où il se tient quand elle est ouverte : assis sur le bord de la fenêtre. */
  const perch = useCallback(() => {
    const p = panel.current, { h } = size();
    return p ? { x: p.offsetLeft + 16, y: p.offsetTop - h + 5 } : home();
  }, [home]);
  const settle = useCallback(() => { cancelAnimationFrame(raf.current); moving.current = false; flying.current = false; push.current.rot = 0; push.current.squash = 0; at.current.vx = at.current.vy = 0; }, []);
  /** Il saute d'un endroit à l'autre. */
  const hop = useCallback((to: () => { x: number; y: number }, then?: ClipName, ms = 0) => {
    settle();
    const goal = to(), a = { ...at.current }, far = Math.hypot(goal.x - a.x, goal.y - a.y);
    if (calm() || far < 6) { put(goal.x, goal.y); play(then ?? "idle", ms); return; }
    const start = performance.now(), time = clamp(360 + far * 0.35, 380, 640), arc = clamp(far * 0.28, 40, 130);
    play("happy");
    moving.current = true;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / time), e = k * k * (3 - 2 * k), b = to();
      put(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - Math.sin(Math.PI * k) * arc);
      push.current.rot = Math.sin(Math.PI * k) * (b.x > a.x ? 10 : -10);
      if (k < 1) { raf.current = requestAnimationFrame(step); return; }
      settle();
      play(then ?? "idle", ms);
      land(0.6);
    };
    raf.current = requestAnimationFrame(step);
  }, [play, put, settle]);
  /** Petit rebond à l'atterrissage. */
  const land = (force: number) => {
    const start = performance.now();
    const step = (t: number) => {
      const k = (t - start) / 420;
      if (k >= 1) { push.current.squash = 0; return; }
      push.current.squash = Math.cos(k * 11) * force * (1 - k) ** 2;
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };
  const store = useCallback(() => {
    const r = room();
    saved.current = { ...saved.current, rx: r.right > 0 ? clamp(at.current.x / r.right, 0, 1) : 1, ry: r.bottom > 0 ? clamp(at.current.y / r.bottom, 0, 1) : 1 };
    write("localStorage", pepiteKey, saved.current);
  }, [room]);
  const tuck = useCallback((where: "left" | "right" | undefined) => {
    saved.current = { ...saved.current, side: where, rest: undefined };
    setSide(where); setRest(undefined);
    write("localStorage", pepiteKey, saved.current);
  }, []);
  /** On s'occupe de lui : il n'est plus au repos, et le compte repart de zéro. */
  const touched = useRef(0);
  const wakeUp = useCallback(() => {
    touched.current = performance.now();
    if (!saved.current.rest) return;
    saved.current = { ...saved.current, rest: undefined };
    setRest(undefined);
    write("localStorage", pepiteKey, saved.current);
  }, []);
  /** Il glisse doucement vers le bord le plus proche et n'y laisse dépasser que le bout de son nez. */
  const retire = useCallback(() => {
    const { w } = size(), a = { ...at.current }, edge = saved.current.side ?? (a.x + w / 2 < innerWidth / 2 ? "left" : "right");
    saved.current = { ...saved.current, rest: edge };
    setRest(edge);
    write("localStorage", pepiteKey, saved.current);
    settle();
    const goal = home();
    if (calm()) { put(goal.x, goal.y); return; }
    const start = performance.now();
    moving.current = true;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 900), e = k * k * (3 - 2 * k), b = home();
      put(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e);
      if (k < 1) raf.current = requestAnimationFrame(step); else settle();
    };
    raf.current = requestAnimationFrame(step);
  }, [home, put, settle]);

  // Position de départ, et suivi de la taille de l'écran.
  useEffect(() => {
    const s = read<Saved>("localStorage", pepiteKey);
    if (s && Number.isFinite(s.rx) && Number.isFinite(s.ry)) saved.current = s;
    // Au téléphone, il commence rangé au bord pour ne rien recouvrir.
    else saved.current = innerWidth > 900 ? { rx: 1, ry: 0.86 } : { rx: 1, ry: 0.62, side: "right" };
    setSide(saved.current.side); setRest(saved.current.rest);
    setOff(!!saved.current.off);
    const past = read<Line[]>("sessionStorage", CHAT);
    if (Array.isArray(past)) { setLines(past); seq.current = Math.max(0, ...past.map((l) => l.key)) + 1; }
    const change = (e: Event) => { const hidden = !!(e as CustomEvent<boolean>).detail; saved.current = { ...saved.current, off: hidden }; write("localStorage", pepiteKey, saved.current); setOff(hidden); if (hidden) setOpen(false); };
    window.addEventListener("mentora-pepite-off", change);
    return () => { window.removeEventListener("mentora-pepite-off", change); clearTimeout(revert.current); clearTimeout(thinking.current); clearTimeout(quiet.current); clearTimeout(next.current); clearTimeout(opening.current); clearTimeout(jet.current); cancelAnimationFrame(raf.current); };
  }, []);
  // Il disparaît (accueil, bouton d'arrêt) : rien ne reste ouvert ni en suspens.
  useEffect(() => { if (!hidden) return; clearTimeout(revert.current); clearTimeout(opening.current); clearTimeout(jet.current); opening.current = undefined; hits.current = { n: 0, at: -1e9 }; setFlaque(null); hush(); drag.current = null; sick.current = { score: 0, t: 0, level: 0, ways: [0, 0], ends: [0, 0], out: false }; opened.current = false; setOpen(false); setMood("idle"); settle(); }, [hidden, hush, settle]);
  useEffect(() => {
    if (hidden) return;
    // Un saut ou un lancer en cours vise déjà le bon endroit : on ne le coupe pas.
    const fit = () => { if (drag.current || moving.current || opened.current !== open) return; settle(); const p = opened.current ? perch() : home(); put(p.x, p.y); };
    fit();
    // La barre du bas se mesure juste après l'affichage de l'espace membre.
    const late = setTimeout(fit, 700);
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    const watch = new ResizeObserver(() => { if (opened.current) fit(); });
    if (panel.current) watch.observe(panel.current);
    return () => { clearTimeout(late); window.removeEventListener("resize", fit); window.visualViewport?.removeEventListener("resize", fit); watch.disconnect(); };
  }, [hidden, open, home, perch, put, settle]);

  // Quand il ne se passe rien : il demande si tu dors, puis s'endort. Il se réveille quand on revient.
  useEffect(() => {
    if (hidden || open) return;
    let ask: ReturnType<typeof setTimeout>, nap: ReturnType<typeof setTimeout>, asleep = false;
    const free = () => !drag.current && !moving.current && !sick.current.out && !document.hidden;
    const wake = () => {
      clearTimeout(ask); clearTimeout(nap);
      if (asleep) { asleep = false; play("shock", 900); say("reveil"); }
      ask = setTimeout(() => { if (!free()) return; const t = performance.now(); if (t - said.current.idle > 300000 && say("calme")) { said.current.idle = t; play("ask", 2600); } }, 45000);
      nap = setTimeout(() => { if (!free()) return; asleep = true; play("sleep"); say("sommeil"); }, 90000);
    };
    wake();
    const events = ["pointermove", "pointerdown", "keydown", "scroll"] as const;
    for (const e of events) window.addEventListener(e, wake, { passive: true });
    return () => { clearTimeout(ask); clearTimeout(nap); for (const e of events) window.removeEventListener(e, wake); };
  }, [hidden, open, play, say]);
  // Oublié un moment, il se range sur le côté pour laisser voir la page. Il y reste d'une page à l'autre, jusqu'à ce qu'on le touche.
  useEffect(() => {
    if (hidden || open || rest) return;
    touched.current = performance.now();
    const timer = setInterval(() => {
      if (performance.now() - touched.current < REST || document.hidden || drag.current || moving.current || hovering.current || sick.current.out || opening.current !== undefined) return;
      retire();
    }, 1000);
    return () => clearInterval(timer);
  }, [hidden, open, rest, retire]);
  // Ce qu'il remarque tout seul : l'heure, le retour sur l'onglet, une page qui défile trop vite.
  useEffect(() => {
    if (hidden) return;
    const hour = new Date().getHours(), day = new Date().toDateString(), late = hour >= 23 || hour < 5;
    const hello = setTimeout(() => {
      if (late ? read("sessionStorage", "mentora-bino-nuit") : read("localStorage", "mentora-bino-jour") === day) return;
      if (!say(late ? "nuit" : "bonjour")) return;
      if (late) write("sessionStorage", "mentora-bino-nuit", true); else write("localStorage", "mentora-bino-jour", day);
      if (!sick.current.out && !drag.current) play(late ? "ask" : "wave", 1800);
    }, 2500);
    let left = 0, top = scrollY, far = 0, since = performance.now();
    const tab = () => { if (document.hidden) { left = performance.now(); return; } if (left && performance.now() - left > 60000 && say("retour")) play("wave", 1600); };
    const roll = () => {
      const t = performance.now();
      if (t - since > 2000) { since = t; far = 0; }
      far += Math.abs(scrollY - top); top = scrollY;
      if (far > 7000) { far = 0; if (!drag.current && !sick.current.out && say("defile")) play("tournis", 1800); }
    };
    document.addEventListener("visibilitychange", tab);
    window.addEventListener("scroll", roll, { passive: true });
    return () => { clearTimeout(hello); document.removeEventListener("visibilitychange", tab); window.removeEventListener("scroll", roll); };
  }, [hidden, play, say]);

  /* ---- ouvrir, fermer ---- */
  const show = useCallback(() => {
    const screen = new URLSearchParams(location.search).get("mobile") || (location.pathname.startsWith("/guides") ? "guides" : "home");
    setNear(at.current.x + size().w / 2 < innerWidth / 2 ? "left" : "right");
    setFirst(starters(screen, role.current, !!session));
    hush();
    wakeUp();
    setOpen(true);
    if (session)
      void fetch("/api/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => {
        const mine: Role = d?.profile?.role === "mentor" ? "mentor" : "beginner";
        if (mine !== role.current) { role.current = mine; setFirst(starters(screen, mine, true)); }
      }).catch(() => {});
  }, [session, hush, wakeUp]);
  const hide = useCallback((back = true) => {
    setOpen(false);
    if (back) body.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (open === opened.current) return;
    opened.current = open;
    if (open) {
      hop(perch, "wave", 1700);
      if (matchMedia("(pointer: fine)").matches) input.current?.focus({ preventScroll: true });
      else panel.current?.focus({ preventScroll: true });
    } else {
      clearTimeout(thinking.current);
      setBusy(false);
      hop(home);
      // Après une vraie question, il dit au revoir une fois retourné à sa place.
      if (talked.current) { talked.current = false; clearTimeout(next.current); next.current = setTimeout(() => say("aurevoir"), 750); }
    }
  }, [open, hop, perch, home, say]);
  useEffect(() => {
    if (!open) return;
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog:modal")) hide(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, hide]);

  /* ---- discuter ---- */
  useEffect(() => {
    write("sessionStorage", CHAT, lines.slice(-30));
    const box = log.current, last = box?.querySelector<HTMLElement>("[data-last]");
    // Une longue réponse se lit depuis son début.
    if (box && last) box.scrollTo({ top: Math.max(0, last.offsetTop - 14), behavior: calm() ? "instant" : "smooth" });
  }, [lines, busy]);
  const send = (text: string, id?: string) => {
    const words = text.trim().slice(0, 300);
    if (!words || busy) return;
    setDraft("");
    talked.current = true;
    setLines((l) => [...l, { key: seq.current++, me: words }]);
    setBusy(true);
    play("think");
    const reply = id ? answer(id, role.current) : ask(words, role.current);
    const wait = new Promise<void>((done) => { thinking.current = setTimeout(done, calm() ? 0 : 420 + Math.min(420, reply.text.length)); });
    const live = reply.live === "balance" && session
      ? fetch("/api/member-ui", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => (Number.isFinite(d?.balance) ? `Tu as ${d.balance.toLocaleString("fr-FR")} crédit${d.balance > 1 ? "s" : ""}.` : "")).catch(() => "")
      : Promise.resolve("");
    void Promise.all([live, wait]).then(([exact]) => {
      const full = exact ? { ...reply, text: `${exact} ${reply.text}` } : reply;
      setLines((l) => [...l, { key: seq.current++, reply: full }]);
      setBusy(false);
      play(full.mood ?? "talk", clamp(full.text.length * 26, 1200, 3600));
    });
  };
  const submit = (e: FormEvent) => { e.preventDefault(); send(draft); };
  const restart = () => { clearTimeout(thinking.current); setBusy(false); setLines([]); play("wave", 1500); };

  /* ---- secouer ---- */
  /** Trop, c'est trop : il lâche la main, il vomit, puis il râle. */
  const vomit = (line?: string) => {
    const r = room();
    drag.current = null;
    sick.current = { ...sick.current, score: 0, level: 0, out: true };
    settle(); hush(); tuck(undefined);
    put(clamp(at.current.x, 8, r.right), clamp(at.current.y, 60, r.bottom - 12)); store();
    play("vomi", 3000);
    // Quand la bouche s'ouvre, ça part vers l'écran.
    clearTimeout(jet.current);
    jet.current = setTimeout(() => setFlaque({ key: seq.current++, x: at.current.x + r.w * 0.49, y: at.current.y + r.h * 0.7 }), 560);
    next.current = setTimeout(() => { sick.current.out = false; play("malade", 2600); say("vomi", line); }, 2950);
  };
  /** Compte les allers-retours rapides de la main. */
  const shaken = (x: number, y: number) => {
    const s = sick.current, t = performance.now();
    s.score = Math.max(0, s.score - ((t - s.t) / 1000) * SICK.calm);
    s.t = t;
    [x, y].forEach((v, i) => {
      const way = s.ways[i], end = s.ends[i];
      if (way && (v - end) * way >= 0) { s.ends[i] = v; return; }
      if (Math.abs(v - end) < 26) return;
      if (way) s.score += SICK.turn;
      s.ways[i] = v > end ? 1 : -1; s.ends[i] = v;
    });
    if (s.score >= SICK.out) { vomit(); return; }
    const level = s.score >= SICK.belly ? 2 : s.score >= SICK.dizzy ? 1 : s.score < SICK.dizzy / 2 ? 0 : Math.min(s.level, 1);
    if (level === s.level) return;
    const worse = level > s.level;
    s.level = level;
    play(level === 2 ? "malade" : level ? "tournis" : "drag");
    if (worse) say(level === 2 ? "nausee" : "secoue");
  };

  /* ---- taper ---- */
  /** Un coup, venu de la gauche (1) ou de la droite (-1). Au dixième, il s'écroule. */
  const punch = (way: number, line?: string) => {
    const h = hits.current;
    h.n++; h.at = touched.current = performance.now();
    settle(); clearTimeout(next.current);
    if (h.n >= 10) {
      h.n = 0; sick.current.out = true;
      play("ko"); say("ko", line);
      next.current = setTimeout(() => { sick.current.out = false; play("shock", 900); }, 3600);
      return;
    }
    play("aie", 700);
    if (h.n % 3 === 1) say("tape", line);
    if (calm()) return;
    const start = performance.now();
    const kick = (t: number) => {
      const k = Math.min(1, (t - start) / 520), left = (1 - k) ** 2;
      push.current.rot = way * 30 * left * Math.cos(k * 13);
      push.current.squash = 0.55 * left * Math.cos(k * 16);
      if (k < 1) raf.current = requestAnimationFrame(kick); else settle();
    };
    raf.current = requestAnimationFrame(kick);
  };

  /* ---- les essais lancés depuis l'atelier ---- */
  const act = ({ moment, text }: Play) => {
    if (drag.current || sick.current.out) return;
    hush();
    const line = text || pick(moment, conf.current, said.current.text) || "…", mood = moments[moment].mood, speak = () => say(moment, line);
    /** Une main invisible le secoue pendant `ms`. */
    const shake = (ms: number, then: () => void) => {
      const o = { ...at.current }, start = performance.now();
      settle(); moving.current = true; play("tournis");
      if (calm()) { settle(); then(); return; }
      const step = (t: number) => {
        const k = (t - start) / ms, r = room();
        if (k > 0.55 && ms > 2000 && !sick.current.level) { sick.current.level = 2; play("malade"); say("nausee"); }
        put(clamp(o.x + Math.sin((t - start) / 42) * 46, 8, r.right), clamp(o.y + Math.cos((t - start) / 61) * 14, 60, r.bottom));
        push.current.rot = Math.cos((t - start) / 42) * 20;
        if (k < 1) { raf.current = requestAnimationFrame(step); return; }
        settle(); sick.current.level = 0; put(o.x, o.y); then();
      };
      raf.current = requestAnimationFrame(step);
    };
    if (moment === "vomi") return shake(2600, () => vomit(line));
    if (moment === "tape" || moment === "ko") {
      const total = moment === "ko" ? 10 : 3;
      hits.current.n = 0;
      const serie = (i: number) => { punch(i % 2 ? -1 : 1, moment === "ko" && i < total - 1 ? undefined : line); if (i < total - 1) next.current = setTimeout(() => serie(i + 1), 190); };
      return serie(0);
    }
    if (moment === "secoue") return shake(900, () => { play("tournis", 2400); speak(); });
    if (moment === "nausee") return shake(1500, () => { play("malade", 3400); speak(); });
    if (moment === "lance" && !calm()) { settle(); at.current.vx = at.current.x > innerWidth / 2 ? -34 : 34; at.current.vy = -20; return fling(true, true, line); }
    if (moment === "deplace") {
      const r = room(), x = clamp(at.current.x + (at.current.x > innerWidth / 2 ? -150 : 150), 8, r.right), y = at.current.y;
      hop(() => ({ x, y }), "wink", 1500);
      next.current = setTimeout(() => { store(); speak(); }, 700);
      return;
    }
    play(mood, moment === "sommeil" ? 5000 : 2600);
    speak();
  };
  const acting = useRef(act);
  useEffect(() => { acting.current = act; });
  useEffect(() => {
    if (hidden) return;
    const on = (e: Event) => {
      const what = (e as CustomEvent<Play>).detail;
      if (opened.current) setOpen(false);
      const edge = saved.current.rest ?? saved.current.side, away = opened.current || !!edge;
      touched.current = performance.now();
      if (edge && what.moment !== "bord") { if (saved.current.side) saved.current.rx = edge === "left" ? 0 : 1; tuck(undefined); if (!opened.current) hop(home); }
      clearTimeout(next.current);
      if (away) next.current = setTimeout(() => acting.current(what), 850); else acting.current(what);
    };
    window.addEventListener(PLAY, on);
    return () => window.removeEventListener(PLAY, on);
  }, [hidden, hop, home, tuck]);

  /* ---- déplacer ---- */
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0 || open || sick.current.out) return;
    if (flying.current) say("rattrape");
    settle();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: at.current.x, top: at.current.y, moved: false, t: performance.now() };
    dragged.current = false;
    touched.current = performance.now();
    at.current.vx = at.current.vy = 0;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
    if (!d.moved) { clearTimeout(opening.current); opening.current = undefined; d.moved = dragged.current = true; sick.current = { score: 0, t: performance.now(), level: 0, ways: [0, 0], ends: [e.clientX, e.clientY], out: false }; setSide(undefined); wakeUp(); play("drag"); }
    const { w, h } = size(), x = clamp(d.left + e.clientX - d.x, -w * 0.5, innerWidth - w * 0.5), y = clamp(d.top + e.clientY - d.y, 24, innerHeight - h), t = performance.now(), dt = Math.max(8, t - d.t);
    // Vitesse lissée : elle sert au lancer et au balancement.
    at.current.vx = clamp(at.current.vx * 0.6 + ((x - at.current.x) / dt) * 16 * 0.4, -FAST, FAST);
    at.current.vy = clamp(at.current.vy * 0.6 + ((y - at.current.y) / dt) * 16 * 0.4, -FAST, FAST);
    d.t = t;
    push.current.rot = calm() ? 0 : clamp(at.current.vx * 1.5, -26, 26);
    put(x, y);
    shaken(e.clientX, e.clientY);
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    const r = room(), edge = e.clientX < 26 ? "left" : e.clientX > innerWidth - 26 ? "right" : undefined;
    const far = Math.hypot(at.current.x - d.left, at.current.y - d.top), level = sick.current.level;
    sick.current.score = sick.current.level = 0;
    // Barbouillé : il se pose là, sans élan.
    if (level) { settle(); tuck(undefined); put(clamp(at.current.x, 8, r.right), clamp(at.current.y, 60, r.bottom)); store(); play(level > 1 ? "malade" : "tournis", level > 1 ? 3400 : 2200); return; }
    // Lâché tout au bord : il se range et ne laisse dépasser que la moitié.
    if (edge) { say("bord"); settle(); saved.current.ry = clamp(at.current.y / r.bottom, 0, 1); tuck(edge); hop(home); return; }
    tuck(undefined);
    if (performance.now() - d.t > 90) at.current.vx = at.current.vy = 0;
    const fast = Math.hypot(at.current.vx, at.current.vy) > 9;
    if (calm()) { settle(); put(clamp(at.current.x, 8, r.right), clamp(at.current.y, 60, r.bottom)); store(); play("idle"); if (far > 60) say("deplace"); return; }
    store();
    fling(fast, far > 60);
  };
  /** Lancé : il glisse, rebondit sur les bords, puis se pose. */
  const fling = (fast: boolean, moved: boolean, line?: string) => {
    const r = room();
    moving.current = true;
    flying.current = fast;
    let before = performance.now();
    const glide = (t: number) => {
      // Selon le temps écoulé, pas le nombre d'images : même lancer sur un écran 60 ou 120 Hz.
      const p = at.current, n = clamp((t - before) / 16.7, 0.2, 3), slow = 0.93 ** n;
      let x = p.x + p.vx * n, y = p.y + p.vy * n, hit = 0;
      before = t;
      p.vx *= slow; p.vy *= slow;
      if (x < 8 || x > r.right) { x = clamp(x, 8, r.right); hit = Math.abs(p.vx); p.vx *= -0.55; }
      if (y < 60 || y > r.bottom) { y = clamp(y, 60, r.bottom); hit = Math.max(hit, Math.abs(p.vy)); p.vy *= -0.55; }
      push.current.squash = hit > 2 ? Math.min(0.7, hit * 0.05) : push.current.squash * 0.8;
      push.current.rot = clamp(p.vx * 1.3, -24, 24);
      put(x, y);
      if (Math.hypot(p.vx, p.vy) > 0.35) { raf.current = requestAnimationFrame(glide); return; }
      settle(); store();
      play(fast ? "laugh" : "wink", fast ? 1500 : 1100);
      if (fast || moved) say(fast ? "lance" : "deplace", line);
      land(0.45);
    };
    raf.current = requestAnimationFrame(glide);
  };
  const keys = (e: KeyboardEvent<HTMLButtonElement>) => {
    const way = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, number[]>)[e.key];
    if (!e.altKey || !way || open) return;
    e.preventDefault();
    settle();
    const r = room();
    tuck(undefined);
    put(clamp(at.current.x + way[0] * 24, 8, r.right), clamp(at.current.y + way[1] * 24, 60, r.bottom));
    store();
  };
  const click = (e: MouseEvent<HTMLButtonElement>) => {
    if (sick.current.out) return;
    if (dragged.current) { dragged.current = false; return; }
    if (!open) {
      // Au clavier, ou avec un lecteur d'écran, il n'y a pas de coups : on ouvre tout de suite.
      if (e.detail === 0) return show();
      const again = opening.current !== undefined || performance.now() - hits.current.at < 900;
      clearTimeout(opening.current); opening.current = undefined;
      if (again) return punch(e.clientX < at.current.x + size().w / 2 ? 1 : -1);
      // Un seul clic ouvre la discussion ; un deuxième aussitôt après, et c'est un coup.
      hits.current.n = 0;
      if (!calm()) land(0.35);
      opening.current = setTimeout(() => { opening.current = undefined; show(); }, 280);
      return;
    }
    // Chatouilles : une réaction différente à chaque fois.
    const list: ClipName[] = ["laugh", "love", "wink", "cool", "danse", "shock"];
    play(list[seq.current++ % list.length], 1500);
  };
  if (hidden) return null;
  const last = lines[lines.length - 1], ideas = busy ? [] : last ? (last.reply?.next ?? []) : first;
  return (
    <div className="pep" data-open={open || undefined}>
      {open && <div className="pep-shade" onClick={() => hide()} />}
      <section ref={panel} className="pep-panel" data-near={near} hidden={!open} role="dialog" aria-labelledby="pep-name" tabIndex={-1}>
        <header>
          <div><h2 id="pep-name">Bino</h2><p>Réponses écrites par Mentora</p></div>
          <button type="button" onClick={restart} disabled={!lines.length} aria-label="Recommencer la discussion" title="Recommencer"><RotateCcw size={18} /></button>
          <button type="button" onClick={() => { tuck(near); hide(false); }} aria-label="Ranger Bino au bord de l’écran" title="Ranger au bord"><PanelRightClose size={19} style={near === "left" ? { transform: "scaleX(-1)" } : undefined} /></button>
          <button type="button" onClick={() => hide()} aria-label="Fermer la discussion" title="Fermer"><X size={20} /></button>
        </header>
        <div className="pep-log" ref={log}>
          <div className="pep-said" data-last={lines.length ? undefined : ""}><p>Salut, moi c’est Bino. Tu cherches quoi ?</p></div>
          <div role="log" aria-live="polite">
            {lines.map((l, i) => l.me !== undefined
              ? <p className="pep-me" key={l.key} data-last={i === lines.length - 1 ? "" : undefined}><span className="lab-sr">Toi : </span>{l.me}</p>
              : (
                <div className="pep-said" key={l.key} data-last={i === lines.length - 1 ? "" : undefined}>
                  <span className="lab-sr">Bino : </span>
                  <p>{l.reply!.text}</p>
                  {l.reply!.steps && <ol>{l.reply!.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
                  {l.reply!.links && <div className="pep-links">{l.reply!.links.map((a) => <a key={a.href} href={a.href} {...(a.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : { onClick: () => hide(false) })}>{a.label}</a>)}</div>}
                </div>
              ))}
          </div>
          {busy && <p className="pep-wait" role="status"><span className="lab-sr">Bino cherche…</span><i /><i /><i /></p>}
          {ideas.length > 0 && <div className="pep-ideas" role="group" aria-label="Questions proposées">{ideas.map((id) => <button type="button" key={id} onClick={() => send(question(id), id)}>{question(id)}</button>)}</div>}
          {!last && <a className="pep-test" href={owner ? "/?mobile=bino&uiTab=profile#workspace" : "/?mobile=settings&settingsSection=general#profile"}>{owner ? "Régler Bino" : "Masquer Bino"}</a>}
        </div>
        <form onSubmit={submit}>
          <input ref={input} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} placeholder="Écris ta question" aria-label="Ta question à Bino" autoComplete="off" enterKeyHint="send" />
          <button type="submit" disabled={!draft.trim() || busy} aria-label="Envoyer"><ArrowUp size={20} /></button>
        </form>
      </section>
      <button
        ref={body} type="button" className="pep-body" data-side={open ? undefined : rest ?? side} data-rest={(!open && rest) || undefined} aria-expanded={open}
        aria-label={open ? "Bino" : "Parler à Bino, l’aide de Mentora"} title={open ? undefined : "Un clic pour me parler, plusieurs pour me taper, glisse pour me déplacer"}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} onClick={click}
        onPointerEnter={(e) => { if (e.pointerType === "mouse" && !open && !drag.current && !hovering.current) { hovering.current = true; if (sick.current.out || moving.current) return; play("wave", 1500); clearTimeout(next.current); next.current = setTimeout(() => { if (hovering.current && !drag.current) say("survol"); }, 2500); } }}
        onPointerLeave={() => { if (hovering.current && !sick.current.out) clearTimeout(next.current); if (hovering.current) touched.current = performance.now(); hovering.current = false; }}
      >
        <Bino mood={mood} follow push={push} />
      </button>
      {flaque && <Flaque key={flaque.key} x={flaque.x} y={flaque.y} onEnd={() => setFlaque(null)} />}
      {bulle && !open && <div ref={bubble} className="pep-bulle" aria-hidden="true"><p key={bulle.key}>{bulle.text}</p></div>}
    </div>
  );
}
