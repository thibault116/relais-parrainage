// Pépite, la mascotte de Mentora : une moitié du M (tête ronde qui flotte, corps en arche) et une étiquette dorée.
// Un seul dessin pour tout : site, chatbot, emojis et images. pepiteMarkup(pose) rend le contenu d'un <svg viewBox="0 0 400 440">.
export type Eyes = "open" | "happy" | "closed" | "wide" | "sad" | "angry" | "star" | "heart" | "wink" | "puppy" | "none";
export type Mouth = "smile" | "big" | "talk" | "o" | "flat" | "sad" | "smirk" | "wob" | "teeth" | "none";
export type Glyph = "m" | "ask" | "bang" | "dots" | "check" | "heart" | "euro" | "zzz" | "cross" | "star" | "none";
export type HandKind = "open" | "thumb" | "point" | "fist";
export type Hand = { x: number; y: number; rot?: number; s?: number; kind?: HandKind; flip?: boolean };
export type Pose = {
  x?: number; y?: number; rot?: number; s?: number;
  hx?: number; hy?: number; hrot?: number; hsx?: number; hsy?: number;
  look?: [number, number]; eyes?: Eyes; blink?: number; mouth?: Mouth; open?: number; brow?: number; blush?: number; flush?: number; es?: number;
  squash?: number; lean?: number; footL?: [number, number]; footR?: [number, number];
  tag?: number; glyph?: Glyph; dots?: number; lift?: number;
  handL?: Hand | null; handR?: Hand | null;
  tears?: number; shadow?: number;
  under?: string; mid?: string; over?: string;
};
export const INK = "#2a0a5c";
export const PEPITE_VIEWBOX = "0 0 400 440";
const TAU = Math.PI * 2;
const n = (x: number) => +x.toFixed(1);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
type P = [number, number];

const stops = (s: [number, string, number?][]) => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? "" : ` stop-opacity="${a}"`}/>`).join("");
const radial = (id: string, cx: number, cy: number, r: number, s: [number, string, number?][]) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`;
const linear = (id: string, x1: number, y1: number, x2: number, y2: number, s: [number, string, number?][], user = false) => `<linearGradient id="${id}"${user ? ' gradientUnits="userSpaceOnUse"' : ""} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;
/** Dégradés, à poser une fois par <svg>. Le préfixe évite les conflits quand plusieurs Pépite sont sur la page. */
export const pepiteDefs = (p = "pp") =>
  radial(`${p}h`, 0.35, 0.27, 0.86, [[0, "#f8e9ff"], [0.28, "#dfb9ff"], [0.62, "#b67cfb"], [0.88, "#8b4cec"], [1, "#7436da"]]) +
  linear(`${p}l`, 110, 270, 190, 410, [[0, "#f5e2ff"], [0.45, "#d5a8ff"], [1, "#a667f5"]], true) +
  linear(`${p}d`, 150, 290, 290, 400, [[0, "#5a1fc4"], [0.5, "#7a35e0"], [1, "#4a12b0"]], true) +
  linear(`${p}g`, 0, 0, 1, 1, [[0, "#fff2ad"], [0.42, "#ffd353"], [1, "#f59f1d"]]) +
  linear(`${p}t`, 0, 0, 0, 1, [[0, "#d6f5ff"], [1, "#58b6ff"]]) +
  linear(`${p}k`, 0, 0, 1, 1, [[0, "#ff9ad5"], [1, "#e2419f"]]) +
  radial(`${p}o`, 0.5, 0.5, 0.5, [[0, "#1b0545", 0.42], [1, "#1b0545", 0]]) +
  radial(`${p}s`, 0.5, 0.5, 0.5, [[0, "#12032e", 0.55], [0.7, "#12032e", 0.3], [1, "#12032e", 0]]);

const line = (w: number, c = INK, extra = "") => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}`;
const at = (x: number, y: number, r: number, s: number, c: string, sy = s) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${+s.toFixed(3)} ${+sy.toFixed(3)})">${c}</g>`;
const starPoints = (R: number, r: number, k = 5) => Array.from({ length: k * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / k, q = i % 2 ? r : R; return `${n(Math.cos(a) * q)},${n(Math.sin(a) * q)}`; }).join(" ");
const heartPath = "M0 34C-46 4-40-34-16-34C-6-34 0-26 0-20C0-26 6-34 16-34C40-34 46 4 0 34Z";

/* ---- corps : un ruban plié en arche, comme les jambes du M ---- */
type Slice = { p: P; nx: number; ny: number; u: number };
const bez = (a: P, b: P, c: P, d: P, t: number): P => { const u = 1 - t; return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]) as P; };
function arch(footL: P, footR: P, top: P): Slice[] {
  const spread = (footR[0] - footL[0]) / 2, pts: P[] = [], N = 14;
  const a: [P, P, P, P] = [footL, [footL[0] + 3, lerp(footL[1], top[1], 0.62)], [top[0] - spread * 0.72, top[1]], top];
  const b: [P, P, P, P] = [top, [top[0] + spread * 0.72, top[1]], [footR[0] - 3, lerp(footR[1], top[1], 0.62)], footR];
  for (let i = 0; i <= N; i++) pts.push(bez(...a, i / N));
  for (let i = 1; i <= N; i++) pts.push(bez(...b, i / N));
  return pts.map((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1; return { p, nx: dy / l, ny: -dx / l, u: i / (pts.length - 1) }; });
}
const off = (s: Slice, k: number, along = 0): P => [s.p[0] + s.nx * k - s.ny * along, s.p[1] + s.ny * k + s.nx * along];
const poly = (a: P[]) => `M${a.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
const cap = (s: Slice, w: number, end: boolean): P[] => Array.from({ length: 9 }, (_, i) => { const a = (Math.PI * (i + 1)) / 10, k = end ? 1 : -1; return off(s, w * Math.cos(a) * k, w * 0.6 * Math.sin(a) * k); });

function body(p: string, o: Pose, id: string) {
  const q = o.squash ?? 0, w = 38 + q * 3, lean = o.lean ?? 0;
  const L = o.footL ?? [0, 0], R = o.footR ?? [0, 0];
  const s = arch([130 + L[0] - q * 9, 390 + L[1]], [270 + R[0] + q * 9, 390 + R[1]], [200 + lean, 292 + q * 26]);
  const last = s[s.length - 1], first = s[0];
  const shape = poly([...s.map((k) => off(k, w)), ...cap(last, w, true), ...[...s].reverse().map((k) => off(k, -w)), ...cap(first, w, false)]);
  const light = poly([off(first, w * 1.1, -60), ...s.map((k) => off(k, w * 1.1)), off(last, w * 1.1, 60), off(last, w * 0.66, 60), ...[...s].reverse().map((k) => off(k, lerp(-w * 1.1, w * 0.66, smooth(clamp((k.u - 0.2) / 0.5))))), off(first, -w * 1.1, -60)]);
  const shine = s.slice(5, 13).map((k) => off(k, w * 0.6)), shine2 = s.slice(19, 24).map((k) => off(k, w * 0.86));
  const mid = s[14];
  return `<clipPath id="${id}"><path d="${shape}"/></clipPath><path d="${shape}" fill="url(#${p}d)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><g clip-path="url(#${id})"><path d="${light}" fill="url(#${p}l)"/><ellipse cx="${n(mid.p[0] + 4)}" cy="${n(mid.p[1] - w)}" rx="86" ry="24" fill="url(#${p}o)"/><path d="M${shine.map((k) => k.map(n).join(" ")).join("L")}" ${line(10, "#fff", ' opacity=".75"')}/><path d="M${shine2.map((k) => k.map(n).join(" ")).join("L")}" ${line(5, "#e6c6ff", ' opacity=".55"')}/></g>`;
}

/* ---- visage ---- */
function eye(k: Eyes, x: number, s: number, p: string, o: Pose): string {
  const L = o.look ?? [0, 0], b = clamp(o.blink ?? 0), es = o.es ?? 1;
  if (k === "open" || k === "wide" || k === "puppy") {
    const rx = k === "open" ? 12.5 : k === "wide" ? 14 : 17, ry = (k === "open" ? 17.5 : k === "wide" ? 21 : 20) * (1 - b * 0.9);
    if (b > 0.75) return `<path d="M${x - 13} 2Q${x} 9 ${x + 13} 2" ${line(8)}/>`;
    const gx = n(x - 4 + L[0] * 3), gy = n(-6 * (1 - b) + L[1] * 3);
    return `<ellipse cx="${x}" cy="0" rx="${rx}" ry="${n(ry)}" fill="${INK}"/><ellipse cx="${gx}" cy="${gy}" rx="${k === "puppy" ? 6.5 : 5}" ry="${n((k === "puppy" ? 7.5 : 6) * (1 - b))}" fill="#fff"/><circle cx="${n(x + 5 + L[0] * 2)}" cy="${n(7 * (1 - b))}" r="${k === "puppy" ? 4 : 2.6}" fill="#c79bff"/>`;
  }
  if (k === "happy") return `<path d="M${x - 14} 6Q${x} -16 ${x + 14} 6" ${line(8.5)}/>`;
  if (k === "closed") return `<path d="M${x - 14} -2Q${x} 11 ${x + 14} -2" ${line(8.5)}/>`;
  if (k === "wink") return s < 0 ? eye("open", x, s, p, o) : `<path d="M${x - 14} 5Q${x} -13 ${x + 14} 5" ${line(8.5)}/>`;
  if (k === "sad") return `<ellipse cx="${x}" cy="3" rx="12" ry="${n(15 * (1 - b * 0.9))}" fill="${INK}"/><circle cx="${x - 4}" cy="-3" r="${n(4.5 * (1 - b))}" fill="#fff"/><path d="M${x - s * 11} -29L${x + s * 13} -20" ${line(7)}/>`;
  if (k === "angry") return `<ellipse cx="${x}" cy="3" rx="11.5" ry="${n(14 * (1 - b * 0.9))}" fill="${INK}"/><circle cx="${x - 4}" cy="-2" r="4" fill="#fff"/><path d="M${x - s * 13} -12L${x + s * 14} -26" ${line(8)}/>`;
  if (k === "star") return at(x, 0, s * 6, es, `<polygon points="${starPoints(23, 11.5)}" fill="url(#${p}g)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`);
  if (k === "heart") return at(x, 0, s * 5, 0.62 * es, `<path d="${heartPath}" fill="url(#${p}k)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M-25 -14Q-23 -24 -14 -25" ${line(6, "#fff", ' opacity=".8"')}/>`);
  return "";
}
function mouth(m: Mouth, w: number): string {
  if (m === "smile") return `<path d="M-13 24Q0 37 13 24" ${line(7.5)}/>`;
  if (m === "smirk") return `<path d="M-9 30Q5 34 15 22" ${line(7.5)}/>`;
  if (m === "flat") return `<path d="M-10 29H10" ${line(7.5)}/>`;
  if (m === "sad") return `<path d="M-12 ${n(37 + w * 2)}Q0 ${n(24 - w * 2)} 12 ${n(37 + w * 2)}" ${line(7.5)}/>`;
  if (m === "wob") return `<path d="M-14 31Q-7 ${n(23 + w * 4)} 0 30T14 ${n(30 + w)}" ${line(7)}/>`;
  if (m === "o") return `<ellipse cx="0" cy="33" rx="${n(8.5 + w * 2)}" ry="${n(10.5 + w * 3)}" fill="${INK}"/>`;
  if (m === "teeth") return `<rect x="-17" y="23" width="34" height="16" rx="6" fill="#fff" stroke="${INK}" stroke-width="6"/><path d="M-6 23V39M6 23V39" ${line(3)}/>`;
  if (m === "big" || m === "talk") {
    const h = m === "big" ? 24 + w * 5 : 4 + w * 22, top = 22;
    if (h < 7) return mouth("smile", 0);
    return `<path d="M-18 ${top}Q0 ${top + 4} 18 ${top}C19 ${n(top + h * 0.85)} 10 ${n(top + h)} 0 ${n(top + h)}S-19 ${n(top + h * 0.85)} -18 ${top}Z" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` + (h > 13 ? `<ellipse cx="0" cy="${n(top + h - 5)}" rx="${n(Math.min(10, h * 0.45))}" ry="${n(Math.min(6, h * 0.24))}" fill="#ff7ab8"/>` : "");
  }
  return "";
}
const glyphs: Record<Glyph, (o: Pose) => string> = {
  none: () => "",
  m: () => `<circle cx="-12" cy="-14" r="6.5" fill="${INK}"/><circle cx="12" cy="-14" r="6.5" fill="${INK}"/><path d="M-19 18C-18 5 -17 -2 -11 -2C-4 -2 -5 10 0 10C5 10 4 -2 11 -2C17 -2 18 5 19 18" ${line(8.5)}/>`,
  ask: () => `<path d="M-10 -9C-10 -23 11 -23 11 -9C11 0 0 0 0 9" ${line(8.5)}/><circle cx="0" cy="21" r="5.5" fill="${INK}"/>`,
  bang: () => `<path d="M0 -20V4" ${line(10)}/><circle cx="0" cy="20" r="6" fill="${INK}"/>`,
  dots: (o) => [-14, 0, 14].map((x, i) => { const k = Math.max(0, Math.sin(TAU * ((o.dots ?? 0) - i * 0.16))); return `<circle cx="${x}" cy="${n(4 - k * 9)}" r="${n(4.8 + k * 1.4)}" fill="${INK}"/>`; }).join(""),
  check: () => `<path d="M-14 2L-4 13L15 -11" ${line(9.5)}/>`,
  heart: () => `<path transform="scale(.56)" d="${heartPath}" fill="#d92f8f" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>`,
  euro: () => `<path d="M13 -13A16 16 0 1 0 13 15M-18 -4H4M-18 6H4" ${line(7.5)}/>`,
  zzz: () => `<path d="M-13 -12H1L-13 5H1" ${line(6.5)}/><path d="M6 6H15L6 18H15" ${line(5)}/>`,
  cross: () => `<path d="M-10 -9L10 13M10 -9L-10 13" ${line(9)}/>`,
  star: () => `<polygon transform="translate(0 2)" points="${starPoints(19, 8.5)}" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
};
function label(p: string, o: Pose) {
  const a = o.tag ?? 0, up = o.lift ?? 0;
  const tx = 117 + a * 0.25, ty = -90 - up * 14;
  return `<path d="M14 -84C20 ${n(-128 - up * 16)} ${n(78 + a * 0.2)} ${n(-136 - up * 20)} ${n(tx)} ${n(ty)}" ${line(15)}/><path d="M14 -84C20 ${n(-128 - up * 16)} ${n(78 + a * 0.2)} ${n(-136 - up * 20)} ${n(tx)} ${n(ty)}" ${line(6, "#d3a4ff")}/>` +
    at(tx, ty, -a, 1, `<path d="M-13 -14Q0 -24 13 -14L31 5Q36 10 36 18V70Q36 82 24 82H-24Q-36 82 -36 70V18Q-36 10 -31 5Z" fill="url(#${p}g)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="M-25 19V60" ${line(6, "#fff", ' opacity=".75"')}/><circle cx="0" cy="3" r="8" fill="#5a1fc4" stroke="${INK}" stroke-width="5"/><path d="M0 -6V2" ${line(6, "#d3a4ff")}/>${at(0, 48, 0, 1, glyphs[o.glyph ?? "m"](o))}`);
}
function hand(h: Hand, p: string) {
  const c = "#d9b0ff", F: [string, number][] = h.kind === "open" || !h.kind
    ? [["M-18 6Q-36 2 -45 -12", 21], ["M-14 -10L-21 -38", 20], ["M2 -14L3 -45", 20], ["M17 -9L26 -36", 19]]
    : h.kind === "thumb" ? [["M-12 -6Q-14 -30 -7 -44", 23]] : h.kind === "point" ? [["M2 -10L2 -50", 21]] : [];
  const knuckles = h.kind === "thumb" || h.kind === "point" || h.kind === "fist" ? `<path d="M${h.kind === "thumb" ? "6 -4H24M8 8H25M6 19H20" : "-14 -2V10M0 -4V9M13 -2V9"}" ${line(5, "#8f52e6")}/>` : "";
  return at(h.x, h.y, h.rot ?? 0, h.s ?? 1, `<g transform="scale(${h.flip ? -1 : 1} 1)">${F.map(([d, w]) => `<path d="${d}" ${line(w + 15)}/>`).join("")}<ellipse cx="0" cy="8" rx="35" ry="33" fill="${INK}"/>${F.map(([d, w]) => `<path d="${d}" ${line(w - 2, c)}/>`).join("")}<ellipse cx="0" cy="8" rx="27.500" ry="25.500" fill="${c}"/><path d="M-20 14A25 25 0 0 0 22 18" ${line(7, "#a667f5", ' opacity=".6"')}/><path d="M-15 -4Q-10 -12 0 -12" ${line(6, "#fff", ' opacity=".8"')}/>${knuckles}</g>`);
}
function head(p: string, o: Pose, id: string) {
  const L = o.look ?? [0, 0], e = o.eyes ?? "open", x = 200 + (o.lean ?? 0) * 0.8 + (o.hx ?? 0), y = 146 + (o.squash ?? 0) * 20 + (o.hy ?? 0);
  const fx = n(4 + L[0] * 17), fy = n(8 + L[1] * 13), es = 33 - Math.abs(L[0]) * 3;
  const tears = o.tears ? [-1, 1].map((s) => { const k = (o.tears! + (s > 0 ? 0.5 : 0)) % 1; return at(s * (es + 6), 22 + k * 52, 0, 0.7 * (1 - k * 0.4), `<path d="M0 -20C13 0 16 7 16 13A16 16 0 0 1 -16 13C-16 7 -13 0 0 -20Z" fill="url(#${p}t)" stroke="${INK}" stroke-width="7"/>`); }).join("") : "";
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(o.hrot ?? 0)}) scale(${+(o.hsx ?? 1).toFixed(3)} ${+(o.hsy ?? 1).toFixed(3)})">${label(p, o)}<circle r="90" fill="url(#${p}h)" stroke="${INK}" stroke-width="9"/><clipPath id="${id}"><circle r="85.500"/></clipPath><g clip-path="url(#${id})">${o.flush ? `<circle r="90" fill="#ff2f7e" opacity="${n(o.flush * 10) / 10}"/>` : ""}<path d="M-92 34C-52 66 34 58 92 -26V96H-92Z" fill="#5a1fc4" opacity=".17"/><path d="M72 28A78 78 0 0 1 22 74" ${line(6, "#f3dcff", ' opacity=".55"')}/></g><ellipse cx="-39" cy="-50" rx="21" ry="10" transform="rotate(-38 -39 -50)" fill="#fff" opacity=".95"/><circle cx="-63" cy="-20" r="5" fill="#fff" opacity=".8"/><g transform="translate(${fx} ${fy})"><ellipse cx="${n(-es - 19)}" cy="23" rx="12" ry="7.500" fill="#ff6fc4" opacity="${o.blush ?? 0.42}"/><ellipse cx="${n(es + 19)}" cy="23" rx="12" ry="7.500" fill="#ff6fc4" opacity="${o.blush ?? 0.42}"/>${e === "none" ? "" : eye(e, -es, -1, p, o) + eye(e, es, 1, p, o)}${o.brow ? `<path d="M${n(-es - 13)} ${n(-28 - o.brow * 9)}Q${n(-es)} ${n(-36 - o.brow * 11)} ${n(-es + 13)} ${n(-29 - o.brow * 9)}M${n(es - 13)} ${n(-29 - o.brow * 3)}Q${n(es)} ${n(-36 - o.brow * 4)} ${n(es + 13)} ${n(-28 - o.brow * 3)}" ${line(6.5)}/>` : ""}${mouth(o.mouth ?? "smile", o.open ?? 0)}${tears}</g></g>`;
}
/** Le personnage entier. `p` : préfixe des dégradés posés par pepiteDefs(p). */
export function pepiteMarkup(o: Pose = {}, p = "pp") {
  const y = o.y ?? 0, sh = o.shadow ?? 1;
  return (sh ? `<ellipse cx="${n(200 + (o.x ?? 0))}" cy="418" rx="${n(118 * sh * (1 + Math.min(0, y) / 260))}" ry="${n(13 * sh * (1 + Math.min(0, y) / 260))}" fill="url(#${p}s)"/>` : "") +
    `<g transform="translate(${n(200 + (o.x ?? 0))} ${n(412 + y)}) rotate(${n(o.rot ?? 0)}) scale(${o.s ?? 1}) translate(-200 -412)">${o.under ?? ""}${body(p, o, `${p}cb`)}${o.mid ?? ""}${head(p, o, `${p}ch`)}${o.handL ? hand(o.handL, p) : ""}${o.handR ? hand({ flip: true, ...o.handR }, p) : ""}${o.over ?? ""}</g>`;
}
/** La tête seule, pour les petites tailles (avatar du chat, emoji) : viewBox="0 0 400 400". */
export function pepiteHead(o: Pose = {}, p = "pp", zoom = 1.5) {
  return `<g transform="translate(${n(150 + (o.x ?? 0))} ${n(232 + (o.y ?? 0))}) rotate(${n(o.rot ?? 0)}) scale(${zoom * (o.s ?? 1)}) translate(-200 -146)">${o.under ?? ""}${head(p, { ...o, squash: 0, lean: 0 }, `${p}ch`)}${o.handL ? hand(o.handL, p) : ""}${o.handR ? hand({ flip: true, ...o.handR }, p) : ""}${o.over ?? ""}</g>`;
}
