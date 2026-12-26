// Les animations de Pépite : chaque clip est une boucle, t va de 0 à 1. Le site et les emojis lisent les mêmes.
import type { Pose } from "./rig";
const TAU = Math.PI * 2;
const S = (t: number, k = 1, p = 0) => Math.sin(TAU * (t * k + p));
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (k: number) => k * k * (3 - 2 * k);
/** Va-et-vient doux entre a et b (0 → 1 → 0). */
const hold = (t: number, a: number, b: number, w = 0.06) => ease(seg(t, a, a + w)) * (1 - ease(seg(t, b - w, b)));
const blink = (t: number, ...at: number[]) => Math.max(0, ...at.map((c) => 1 - Math.abs(t - c) / 0.028));
const INK = "#2a0a5c";
const r = (x: number) => +x.toFixed(1);
const heart = (x: number, y: number, s: number, a: number) => (s < 0.02 ? "" : `<g transform="translate(${r(x)} ${r(y)}) rotate(${r(a)}) scale(${s.toFixed(3)})"><path d="M0 34C-46 4-40-34-16-34C-6-34 0-26 0-20C0-26 6-34 16-34C40-34 46 4 0 34Z" fill="#ff5fae" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="M-25-14Q-23-24-14-25" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>`);
export const sparkle = (x: number, y: number, s: number, c = "#fff") => (s < 0.5 ? "" : `<path transform="translate(${r(x)} ${r(y)}) scale(${r(s)})" d="M0-1Q.14-.14 1 0Q.14.14 0 1Q-.14.14-1 0Q-.14-.14 0-1Z" fill="${c}" stroke="${INK}" stroke-width="${(5 / s).toFixed(3)}" stroke-linejoin="round" paint-order="stroke"/>`);
const zed = (x: number, y: number, s: number) => (s < 0.02 ? "" : `<g transform="translate(${r(x)} ${r(y)}) scale(${s.toFixed(3)})"><path d="M-16-16H16L-16 16H16" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><path d="M-16-16H16L-16 16H16" fill="none" stroke="#d9b0ff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></g>`);

export type Clip = { ms: number; f: (t: number) => Pose };
export const clips = {
  idle: { ms: 5200, f: (t) => { const l = hold(t, 0.46, 0.72); return { hy: S(t, 2) * 4 - 2, hrot: l * 4, tag: S(t, 2, 0.12) * 6, look: [l * 0.75, -l * 0.35], blink: blink(t, 0.2, 0.44, 0.9), squash: 0.03 * S(t, 2, 0.5) }; } },
  wave: { ms: 1500, f: (t) => ({ eyes: "happy", mouth: "big", open: 0.2 * S(t, 2), hy: S(t, 2) * 3 - 6, hrot: -6 + S(t) * 2, tag: S(t, 2, 0.1) * 10, handR: { x: 336 + S(t, 2) * 5, y: 226, rot: 12 + S(t, 2) * 20, s: 1.12 } }) },
  think: { ms: 2600, f: (t) => ({ look: [0.65 + S(t) * 0.15, -0.9], brow: 1, mouth: "flat", glyph: "dots", dots: t * 2, hy: S(t) * 3 - 2, hrot: 6 + S(t) * 2, tag: S(t, 1, 0.2) * 5, blink: blink(t, 0.55), handL: { x: 126, y: 238 + S(t) * 3, rot: 18, kind: "fist" } }) },
  talk: { ms: 1300, f: (t) => ({ mouth: "talk", open: clamp(0.3 + 0.3 * S(t, 4) + 0.18 * S(t, 6, 0.3)), hy: S(t, 2) * 3 - 3, hrot: S(t) * 2.5, tag: S(t, 2, 0.15) * 7, blink: blink(t, 0.7), look: [S(t) * 0.12, 0] }) },
  happy: { ms: 900, f: (t) => { const h = Math.sin(Math.PI * clamp(t / 0.78)), land = t > 0.78 ? Math.sin(Math.PI * ((t - 0.78) / 0.22)) : 0; return { eyes: "star", es: 1 + 0.1 * S(t, 2), mouth: "big", open: h * 0.4, y: -h * 62, squash: land * 0.55 - h * 0.25, hy: -h * 10 + land * 6, footL: [-h * 16, -h * 14], footR: [h * 16, -h * 14], tag: -h * 22 + land * 14, lift: h * 0.6, glyph: "star", handL: { x: 66 - h * 6, y: 214 - h * 52 + land * 16, rot: -24 - h * 14 }, handR: { x: 334 + h * 6, y: 214 - h * 52 + land * 16, rot: 24 + h * 14 } }; } },
  laugh: { ms: 640, f: (t) => ({ eyes: "happy", mouth: "big", open: 0.6 + 0.4 * S(t, 2), hrot: -8 + S(t) * 3, hy: Math.abs(S(t)) * -9, squash: Math.abs(S(t)) * -0.08 + 0.06, tag: S(t, 2) * 9, tears: t, blush: 0.65 }) },
  love: { ms: 1500, f: (t) => { const p = 0.5 + 0.5 * S(t, 2); return { eyes: "heart", es: 0.94 + p * 0.22, mouth: "smile", blush: 0.7, glyph: "heart", hy: S(t) * 5 - 5, hrot: S(t) * 5, tag: S(t, 1, 0.2) * 9, over: [[66, 0.55, 0], [372, 0.42, 0.5], [40, 0.36, 0.72]].map(([x, s, o]) => { const k = (t + o) % 1; return heart(x + Math.sin(k * 7) * 9, (x > 300 ? 330 : 214) - k * 170, s * Math.sin(Math.PI * k) * 1.25, S(k, 1) * 14); }).join("") }; } },
  sad: { ms: 2400, f: (t) => ({ eyes: "sad", mouth: "sad", open: 0.4 * S(t, 2), look: [0, 0.35], tears: t, squash: 0.34 + 0.05 * S(t), hy: 6 + S(t) * 3, hrot: -5 + S(t) * 2, tag: 12 + S(t, 1, 0.1) * 5, glyph: "none", blush: 0.25 }) },
  sleep: { ms: 3800, f: (t) => ({ eyes: "closed", mouth: "o", open: S(t) * 0.7 - 0.6, squash: 0.62 + 0.09 * S(t), hy: 4 - S(t) * 4, hrot: 11 + S(t) * 2, tag: 6 + S(t, 1, 0.15) * 3, glyph: "zzz", over: [0, 0.5].map((o) => { const k = (t + o) % 1; return zed(84 - k * 40 + Math.sin(k * 8) * 6, 120 - k * 92, Math.sin(Math.PI * k) * (0.45 + k * 0.5)); }).join("") }) },
  shock: { ms: 1100, f: (t) => { const p = hold(t, 0.06, 0.94, 0.1); return { eyes: p > 0.4 ? "wide" : "open", mouth: "o", open: p * 1.1, brow: p * 1.3, hy: -26 * p, x: S(t, 9) * 2.5 * p, squash: -0.18 * p, glyph: "bang", tag: S(t, 5) * 9 * p, lift: p, blush: 0.25 }; } },
  wink: { ms: 1900, f: (t) => { const p = hold(t, 0.08, 0.92, 0.12); return { eyes: p > 0.5 ? "wink" : "open", mouth: "smirk", hrot: 6 * p, hy: -4 * p, glyph: "check", tag: -8 * p, lift: p * 0.5, handR: { x: 334, y: 262 - p * 26, rot: 4 - 8 * (1 - p), s: 0.7 + 0.42 * p, kind: "thumb" } }; } },
  walk: { ms: 720, f: (t) => { const c = Math.cos(TAU * t), s = S(t); return { footL: [s * 26, -Math.max(0, c) * 28], footR: [-s * 26, -Math.max(0, -c) * 28], lean: 6, y: -Math.abs(c) * 7, hy: Math.abs(s) * 5 - 5, hrot: 4 + s * 3, look: [0.7, 0], tag: -10 + S(t, 2, 0.2) * 9 }; } },
  point: { ms: 1300, f: (t) => ({ eyes: "open", mouth: "smile", look: [0.8, 0.25], hrot: 5, hy: S(t) * 3 - 3, tag: S(t, 1, 0.2) * 6, blink: blink(t, 0.4), handR: { x: 340 + Math.abs(S(t)) * 14, y: 232, rot: 84, kind: "point", s: 1.1 } }) },
  drag: { ms: 800, f: (t) => ({ eyes: "wide", mouth: "o", open: 0.4, brow: 1, hy: -8, squash: -0.75, y: -12, footL: [S(t) * 12, 10 - S(t) * 5], footR: [S(t, 1, 0.35) * 12, 10 + S(t) * 5], tag: S(t, 1, 0.2) * 20, lift: 0.4, glyph: "bang", shadow: 0.55 }) },
  angry: { ms: 760, f: (t) => ({ eyes: "angry", mouth: "teeth", flush: 0.3 + 0.12 * S(t, 2), x: S(t, 5) * 2.4, hy: -4, squash: 0.12, tag: S(t, 4) * 7, glyph: "bang" }) },
  ask: { ms: 2600, f: (t) => ({ eyes: "open", brow: 1, mouth: "o", open: -0.7, hrot: -9 + S(t) * 2, hy: S(t) * 3 - 2, look: [0.15, -0.2], glyph: "ask", tag: S(t, 2) * 8, lift: 0.3, blink: blink(t, 0.4) }) },
  gem: { ms: 1600, f: (t) => ({ eyes: "star", es: 1.06 + 0.12 * S(t, 2), mouth: "big", open: 0.2, hy: S(t, 2) * 4 - 8, tag: S(t, 2, 0.1) * 6, lift: 0.7, glyph: "m", over: sparkle(368, 60, 34 * Math.max(0, S(t))) + sparkle(60, 78, 28 * Math.max(0, S(t, 1, 0.35)), "#ffd95e") + sparkle(262, 34, 24 * Math.max(0, S(t, 1, 0.65)), "#ffd95e") }) },
} satisfies Record<string, Clip>;
export type ClipName = keyof typeof clips;
export const clip = (name: ClipName, ms: number): Pose => { const c: Clip = clips[name]; return c.f((ms % c.ms) / c.ms); };
