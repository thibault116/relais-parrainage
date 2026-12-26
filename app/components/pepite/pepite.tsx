"use client";
import { useEffect, useId, useMemo, useRef, type RefObject } from "react";
import { BINO_VIEWBOX, REPOS_D, REPOS_G, binoDefs, binoMarkup, type Pose, type Trio } from "@/lib/pepite/rig";
import { clip, type ClipName } from "@/lib/pepite/motion";
import { bonnet } from "@/lib/pepite/noel";
import { calm } from "../lab/lab-core";

/** Mouvement ajouté de l'extérieur : balancement et écrasement quand on le déplace. */
export type Push = { rot: number; squash: number };
const zero = { x: 0, y: 0, rot: 0, pli: 0, sx: 1, sy: 1, open: 0.6, mx: 0, my: 0, joues: 0.6, rouge: 0, vert: 0, fl: 0, fr: 0, split: 0, rl: 0, rr: 0 } as const;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const pair = (a: [number, number] = [0, 0], b: [number, number] = [0, 0], k = 1): [number, number] => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
const trio = (a: Trio, b: Trio, k: number): Trio => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Passe d'une humeur à l'autre sans à-coup ; un clignement cache le changement d'yeux. */
function blend(from: Pose, to: Pose, k: number): Pose {
  if (k >= 1) return to;
  const out: Pose = { ...to, look: pair(from.look, to.look, k), lun: trio(from.lun ?? [0, 0, 0], to.lun ?? [0, 0, 0], k), al: trio(from.al ?? REPOS_G, to.al ?? REPOS_G, k), ar: trio(from.ar ?? REPOS_D, to.ar ?? REPOS_D, k), blink: Math.max(to.blink ?? 0, 1 - k * 2.4) };
  for (const key of Object.keys(zero) as (keyof typeof zero)[]) out[key] = mix(from[key] ?? zero[key], to[key] ?? zero[key], k);
  return out;
}
export function Bino({ mood = "idle", pose: fixed, follow = false, push, className, label }: {
  mood?: ClipName;
  /** Une pose fixée par l’écran, à la place d’une humeur. */
  pose?: (ms: number) => Pose;
  /** Suit le curseur des yeux. */
  follow?: boolean;
  push?: RefObject<Push>;
  className?: string;
  label?: string;
}) {
  const id = "b" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const svg = useRef<SVGSVGElement>(null), stage = useRef<SVGGElement>(null);
  const draw = useMemo(() => (pose: Pose) => binoMarkup(bonnet() ? { ...pose, noel: true } : pose, id), [id]);
  const own = useRef(fixed);
  useEffect(() => { own.current = fixed; });
  // Premier dessin fixe : la suite est écrite directement, sans repasser par React.
  const first = useMemo(() => ({ defs: { __html: binoDefs(id) }, body: { __html: draw(clip("idle", 0)) } }), [draw, id]);
  const now = useRef<ClipName>(mood), since = useRef(0), shown = useRef<Pose>({}), from = useRef<Pose>({});
  useEffect(() => {
    if (now.current === mood) return;
    now.current = mood;
    from.current = shown.current;
    since.current = performance.now();
  }, [mood]);
  useEffect(() => {
    const el = svg.current, g = stage.current;
    if (!el || !g) return;
    let raf = 0, last = 0, visible = true, html = "", eyes: [number, number] = [0, 0];
    const aim = { x: 0, y: 0, at: -1e9 };
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const still = calm(), busy = !!own.current || now.current !== "idle" || t - since.current < 500 || t - aim.at < 900 || !!push?.current.rot || !!push?.current.squash;
      if (t - last < (still ? 400 : busy ? 26 : 62)) return;
      last = t;
      // Animations réduites : une pose par humeur, sans mouvement.
      const pose = own.current ? own.current(still ? 260 : t - since.current) : still ? clip(now.current, 260) : blend(from.current, clip(now.current, t - since.current), Math.min(1, (t - since.current) / 260));
      if (follow && !still && (now.current === "idle" || now.current === "talk" || now.current === "wave")) {
        const r = el.getBoundingClientRect(), dx = aim.x - (r.left + r.width / 2), dy = aim.y - (r.top + r.height / 3), d = Math.hypot(dx, dy) || 1, on = t - aim.at < 3500 ? Math.min(1, d / 160) : 0;
        eyes = pair(eyes, [(dx / d) * on, (dy / d) * on], 0.22);
        pose.look = [Math.max(-1, Math.min(1, (pose.look?.[0] ?? 0) * (1 - on) + eyes[0])), Math.max(-1, Math.min(1, (pose.look?.[1] ?? 0) * (1 - on) + eyes[1]))];
        const l = pose.lun ?? [0, 0, 0];
        pose.lun = [l[0] + eyes[0] * 5, l[1] + eyes[1] * 4, l[2] + eyes[0] * 2];
      }
      if (push?.current) { const q = push.current.squash; pose.rot = (pose.rot ?? 0) + push.current.rot; pose.lun = trio(pose.lun ?? [0, 0, 0], pose.lun ?? [0, 0, 0], 1); pose.lun[2] -= push.current.rot * 0.25; pose.sy = (pose.sy ?? 1) - q * 0.2; pose.sx = (pose.sx ?? 1) + q * 0.13; }
      shown.current = pose;
      const next = draw(pose);
      if (next !== html) g.innerHTML = html = next;
    };
    const move = (e: PointerEvent) => { aim.x = e.clientX; aim.y = e.clientY; aim.at = performance.now(); };
    const start = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const tab = () => (document.hidden ? stop() : start());
    // Hors de l'écran ou onglet caché : rien ne tourne.
    const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); else stop(); }, { rootMargin: "80px" });
    watch.observe(el);
    if (follow) window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", tab);
    start();
    return () => { stop(); watch.disconnect(); window.removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", tab); };
  }, [draw, follow, push]);
  return (
    <svg ref={svg} viewBox={BINO_VIEWBOX} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ overflow: "visible" }}>
      <defs dangerouslySetInnerHTML={first.defs} />
      <g ref={stage} dangerouslySetInnerHTML={first.body} />
    </svg>
  );
}
