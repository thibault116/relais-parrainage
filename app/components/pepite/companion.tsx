"use client";
// Bino sur le site : on le déplace, on le lance, on le range au bord, et on lui parle.
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowUp, PanelRightClose, RotateCcw, X } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { answer, ask, question, starters, type Reply, type Role } from "@/lib/pepite/brain";
import type { ClipName } from "@/lib/pepite/motion";
import { calm } from "../lab/lab-core";
import { Bino, type Push } from "./pepite";
import "./pepite.css";

export const pepiteKey = "mentora-pepite";
const CHAT = "mentora-pepite-chat";
type Saved = { rx: number; ry: number; side?: "left" | "right"; off?: boolean };
type Line = { key: number; me?: string; reply?: Reply };
const read = <T,>(store: "localStorage" | "sessionStorage", key: string): T | null => { try { return JSON.parse(window[store].getItem(key) || "null") as T | null; } catch { return null; } };
const write = (store: "localStorage" | "sessionStorage", key: string, value: unknown) => { try { window[store].setItem(key, JSON.stringify(value)); } catch {} };
/** Vitesse maximale d'un lancer, en pixels par 1/60 s. */
const FAST = 38;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function PepiteCompanion() {
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false),
    [mood, setMood] = useState<ClipName>("idle"),
    [side, setSide] = useState<"left" | "right" | undefined>(),
    [near, setNear] = useState<"left" | "right">("right"),
    [off, setOff] = useState(true),
    [lines, setLines] = useState<Line[]>([]),
    [first, setFirst] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [draft, setDraft] = useState("");
  const body = useRef<HTMLButtonElement>(null), panel = useRef<HTMLElement>(null), log = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const at = useRef({ x: 0, y: 0, vx: 0, vy: 0 }), saved = useRef<Saved>({ rx: 1, ry: 1 }), push = useRef<Push>({ rot: 0, squash: 0 });
  const raf = useRef(0), revert = useRef<ReturnType<typeof setTimeout>>(undefined), thinking = useRef<ReturnType<typeof setTimeout>>(undefined), role = useRef<Role>("beginner"), opened = useRef(false), seq = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number; moved: boolean; t: number } | null>(null), dragged = useRef(false), hovering = useRef(false), moving = useRef(false);

  /** Joue une humeur, puis revient au calme. */
  const play = useCallback((name: ClipName, ms = 0) => {
    clearTimeout(revert.current);
    setMood(name);
    if (ms) revert.current = setTimeout(() => setMood("idle"), ms);
  }, []);
  // Caché dans une conversation, il mesure 0 : on garde alors sa taille prévue.
  const size = () => ({ w: body.current?.offsetWidth || (innerWidth > 900 ? 96 : 80), h: body.current?.offsetHeight || (innerWidth > 900 ? 86 : 72) });
  const put = useCallback((x: number, y: number) => {
    at.current.x = x; at.current.y = y;
    if (body.current) body.current.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
  }, []);
  /** Place libre : on laisse la barre du bas du téléphone dégagée. */
  const room = useCallback(() => {
    const { w, h } = size(), dock = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--premium-dock-height")) || 0;
    return { w, h, right: innerWidth - w - 8, bottom: innerHeight - h - 10 - dock };
  }, []);
  /** Où il se tient quand la discussion est fermée. */
  const home = useCallback(() => {
    const r = room(), s = saved.current;
    if (s.side) return { x: s.side === "left" ? -r.w * 0.5 : innerWidth - r.w * 0.5, y: clamp(s.ry * r.bottom, 60, r.bottom) };
    return { x: clamp(s.rx * r.right, 8, r.right), y: clamp(s.ry * r.bottom, 60, r.bottom) };
  }, [room]);
  /** Où il se tient quand elle est ouverte : assis sur le bord de la fenêtre. */
  const perch = useCallback(() => {
    const p = panel.current, { h } = size();
    return p ? { x: p.offsetLeft + 16, y: p.offsetTop - h + 5 } : home();
  }, [home]);
  const settle = useCallback(() => { cancelAnimationFrame(raf.current); moving.current = false; push.current.rot = 0; push.current.squash = 0; at.current.vx = at.current.vy = 0; }, []);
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
    saved.current = { ...saved.current, side: where };
    setSide(where);
    write("localStorage", pepiteKey, saved.current);
  }, []);

  // Position de départ, et suivi de la taille de l'écran.
  useEffect(() => {
    const s = read<Saved>("localStorage", pepiteKey);
    if (s && Number.isFinite(s.rx) && Number.isFinite(s.ry)) saved.current = s;
    // Au téléphone, il commence rangé au bord pour ne rien recouvrir.
    else saved.current = innerWidth > 900 ? { rx: 1, ry: 0.86 } : { rx: 1, ry: 0.62, side: "right" };
    setSide(saved.current.side);
    setOff(!!saved.current.off);
    const past = read<Line[]>("sessionStorage", CHAT);
    if (Array.isArray(past)) { setLines(past); seq.current = Math.max(0, ...past.map((l) => l.key)) + 1; }
    const change = (e: Event) => { const hidden = !!(e as CustomEvent<boolean>).detail; saved.current = { ...saved.current, off: hidden }; write("localStorage", pepiteKey, saved.current); setOff(hidden); if (hidden) setOpen(false); };
    window.addEventListener("mentora-pepite-off", change);
    return () => { window.removeEventListener("mentora-pepite-off", change); clearTimeout(revert.current); clearTimeout(thinking.current); cancelAnimationFrame(raf.current); };
  }, []);
  useEffect(() => {
    if (off) return;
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
  }, [off, open, home, perch, put, settle]);

  // Il s'endort après une minute sans mouvement, et se réveille quand on revient.
  useEffect(() => {
    if (off || open) return;
    let timer: ReturnType<typeof setTimeout>, asleep = false;
    const wake = () => {
      clearTimeout(timer);
      if (asleep) { asleep = false; play("ask", 900); }
      timer = setTimeout(() => { if (!drag.current) { asleep = true; play("sleep"); } }, 60000);
    };
    wake();
    const events = ["pointermove", "pointerdown", "keydown", "scroll"] as const;
    for (const e of events) window.addEventListener(e, wake, { passive: true });
    return () => { clearTimeout(timer); for (const e of events) window.removeEventListener(e, wake); };
  }, [off, open, play]);

  /* ---- ouvrir, fermer ---- */
  const show = useCallback(() => {
    const screen = new URLSearchParams(location.search).get("mobile") || (location.pathname.startsWith("/guides") ? "guides" : "home");
    setNear(at.current.x + size().w / 2 < innerWidth / 2 ? "left" : "right");
    setFirst(starters(screen, role.current, !!session));
    setOpen(true);
    if (session)
      void fetch("/api/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => {
        const mine: Role = d?.profile?.role === "mentor" ? "mentor" : "beginner";
        if (mine !== role.current) { role.current = mine; setFirst(starters(screen, mine, true)); }
      }).catch(() => {});
  }, [session]);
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
    }
  }, [open, hop, perch, home]);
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
    const said = text.trim().slice(0, 300);
    if (!said || busy) return;
    setDraft("");
    setLines((l) => [...l, { key: seq.current++, me: said }]);
    setBusy(true);
    play("think");
    const reply = id ? answer(id, role.current) : ask(said, role.current);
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

  /* ---- déplacer ---- */
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0 || open) return;
    settle();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: at.current.x, top: at.current.y, moved: false, t: performance.now() };
    dragged.current = false;
    at.current.vx = at.current.vy = 0;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
    if (!d.moved) { d.moved = dragged.current = true; setSide(undefined); play("drag"); }
    const { w, h } = size(), x = clamp(d.left + e.clientX - d.x, -w * 0.5, innerWidth - w * 0.5), y = clamp(d.top + e.clientY - d.y, 24, innerHeight - h), t = performance.now(), dt = Math.max(8, t - d.t);
    // Vitesse lissée : elle sert au lancer et au balancement.
    at.current.vx = clamp(at.current.vx * 0.6 + ((x - at.current.x) / dt) * 16 * 0.4, -FAST, FAST);
    at.current.vy = clamp(at.current.vy * 0.6 + ((y - at.current.y) / dt) * 16 * 0.4, -FAST, FAST);
    d.t = t;
    push.current.rot = calm() ? 0 : clamp(at.current.vx * 1.5, -26, 26);
    put(x, y);
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    const r = room(), edge = e.clientX < 26 ? "left" : e.clientX > innerWidth - 26 ? "right" : undefined;
    // Lâché tout au bord : il se range et ne laisse dépasser que la moitié.
    if (edge) { settle(); saved.current.ry = clamp(at.current.y / r.bottom, 0, 1); tuck(edge); hop(home); return; }
    tuck(undefined);
    if (performance.now() - d.t > 90) at.current.vx = at.current.vy = 0;
    const fast = Math.hypot(at.current.vx, at.current.vy) > 9;
    if (calm()) { settle(); put(clamp(at.current.x, 8, r.right), clamp(at.current.y, 60, r.bottom)); store(); play("idle"); return; }
    // Lancé : il glisse, rebondit sur les bords, puis se pose.
    store();
    moving.current = true;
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
  const click = () => {
    if (dragged.current) { dragged.current = false; return; }
    if (!open) return show();
    // Chatouilles : une réaction différente à chaque fois.
    const list: ClipName[] = ["laugh", "love", "wink", "cool", "danse", "shock"];
    play(list[seq.current++ % list.length], 1500);
  };
  if (off) return null;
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
          {!last && <a className="pep-test" href="/atelier/bino">Tester mes 5 scènes</a>}
        </div>
        <form onSubmit={submit}>
          <input ref={input} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} placeholder="Écris ta question" aria-label="Ta question à Bino" autoComplete="off" enterKeyHint="send" />
          <button type="submit" disabled={!draft.trim() || busy} aria-label="Envoyer"><ArrowUp size={20} /></button>
        </form>
      </section>
      <button
        ref={body} type="button" className="pep-body" data-side={open ? undefined : side} aria-expanded={open}
        aria-label={open ? "Bino" : "Parler à Bino, l’aide de Mentora"} title={open ? undefined : "Clique pour me parler, glisse pour me déplacer"}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} onClick={click}
        onPointerEnter={(e) => { if (e.pointerType === "mouse" && !open && !drag.current && !hovering.current) { hovering.current = true; play("wave", 1500); } }}
        onPointerLeave={() => { hovering.current = false; }}
      >
        <Bino mood={mood} follow push={push} />
      </button>
    </div>
  );
}
