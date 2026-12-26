// Bino, la mascotte de Mentora : le M du logo, un côté débutant (clair), un côté parrain (foncé), une paire de lunettes pour deux.
// Un seul dessin pour tout : site, chatbot, emojis et images. binoMarkup(pose, préfixe) rend le contenu d'un <svg viewBox={BINO_VIEWBOX}>, pieds à y = 566.
export type Yeux = "open" | "grand" | "clin" | "joie" | "ferme" | "serre" | "triste" | "fache" | "plisse" | "aucun";
export type Bouche = "sourire" | "malin" | "plat" | "moue" | "triste" | "tremble" | "o" | "dents" | "grand";
export type Trio = [number, number, number];
export type Pose = {
  x?: number; y?: number; rot?: number; pli?: number; sx?: number; sy?: number;
  /** Lunettes seules : décalage et rotation. */
  lun?: Trio; yeux?: Yeux; look?: [number, number]; /** Œil droit seul, quand les moitiés se séparent. */ lookD?: [number, number]; blink?: number;
  bouche?: Bouche; open?: number; mx?: number; my?: number; joues?: number; rouge?: number; /** Teint malade. */ vert?: number;
  /** Mains : x, y, courbure du bras. */
  al?: Trio; ar?: Trio; brasDevant?: boolean; fl?: number; fr?: number;
  /** Les deux moitiés qui se séparent : écart, rotation de chacune, une bouche chacune. */
  split?: number; rl?: number; rr?: number; duo?: boolean;
  /** Il a perdu ses lunettes. */
  nu?: boolean;
  /** Bonnet de Noël. */
  noel?: boolean;
  fond?: string; verre?: (x: number, y: number, i: number) => string; devant?: (x: number, y: number, i: number) => string;
  /** Sur lui (suit ses mouvements), derrière lui, devant lui. */
  sur?: string; avant?: string; apres?: string;
};
export const INK = "#2a0a5c";
export const BINO_VIEWBOX = "0 50 600 540";
export const REPOS_G: Trio = [38, 512, 30], REPOS_D: Trio = [562, 512, 30];
const NOIR = "#1a0440", OR = "#ffc93d", VX = [190, 410], VY = 176;
const n = (x: number) => +x.toFixed(1);
let u = 0;
type Arret = [number, string];
const st = (a: Arret[]) => a.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");
const rad = (id: string, cx: number, cy: number, r: number, a: Arret[]) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${st(a)}</radialGradient>`;
const lin = (id: string, a: Arret[], x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${st(a)}</linearGradient>`;
/** Les identifiants reçoivent un préfixe : plusieurs Bino peuvent vivre sur la même page. */
const scope = (html: string, p: string) => html.replace(/url\(#/g, `url(#${p}`).replace(/ id="/g, ` id="${p}`);
const DEFS = rad("bc", 200, 170, 440, [[0, "#fff"], [0.35, "#efd8ff"], [0.68, "#c48aff"], [1, "#8b3df6"]]) + rad("bf", 420, 170, 460, [[0, "#b26aff"], [0.4, "#6d25f2"], [0.75, "#4210cf"], [1, "#2905a0"]]) +
  `<radialGradient id="oc" cx=".36" cy=".26" r=".85">${st([[0, "#fff"], [0.4, "#f3e1ff"], [0.78, "#cf9cff"], [1, "#a25cf5"]])}</radialGradient><radialGradient id="of" cx=".34" cy=".22" r=".9">${st([[0, "#d9a6ff"], [0.32, "#9a50ff"], [0.7, "#5418ea"], [1, "#2f08b4"]])}</radialGradient>` +
  lin("bo", [[0, "#fff2ad"], [0.42, "#ffd353"], [1, "#f59f1d"]], 1, 1) + lin("bk", [[0, "#ff9ad5"], [1, "#e2419f"]], 1, 1) + lin("be", [[0, "#c9f1ff"], [1, "#4fb0ff"]]);
/** Dégradés, à poser une fois par <svg>. */
export const binoDefs = (p: string) => scope(DEFS, p);
export const L = (d: string, w: number, c = INK, x = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
export const T = (x: number, y: number, r: number, s: number, c: string, sy = s) => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${+s.toFixed(3)} ${+sy.toFixed(3)})">${c}</g>`;
export const E = (x: number, y: number, rx: number, ry: number, f: string, a = "") => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${f}" ${a}/>`;
const S = (d: string, fill: string, inner = "", sw = 11) => { const i = "bn" + u++; return `<path d="${d}" fill="${fill}"/><clipPath id="${i}"><path d="${d}"/></clipPath><g clip-path="url(#${i})">${inner}</g>${L(d, sw)}`; };
const COEUR = "M0 34C-46 4-40-34-16-34C-6-34 0-26 0-20C0-26 6-34 16-34C40-34 46 4 0 34Z";
export const coeur = (x: number, y: number, s: number, r = 0) => T(x, y, r, s, `<path d="${COEUR}" fill="url(#bk)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>${L("M-25 -14Q-23 -24 -14 -25", 6, "#fff", 'opacity=".85"')}`);
export const piece = (x: number, y: number, r: number, k = 1, rot = 0) => T(x, y, rot, (r / 50) * Math.max(0.12, Math.abs(k)), `<circle r="47" fill="url(#bo)" stroke="${INK}" stroke-width="10"/><circle r="33" fill="none" stroke="#e09a1a" stroke-width="4"/>${L("M15 -15A19 19 0 1 0 15 17M-21 -5H6M-21 7H6", 9)}${L("M-31 -20A38 38 0 0 1 -10 -36", 7, "#fff", 'opacity=".9"')}`, r / 50);
export const goutte = (x: number, y: number, s: number, r = 0) => T(x, y, r, s, `<path d="M0 -20C13 0 16 7 16 13A16 16 0 0 1 -16 13C-16 7 -13 0 0 -20Z" fill="url(#be)" stroke="${INK}" stroke-width="8"/>`);
export const eclat = (x: number, y: number, R: number, c = "#fff", rot = 0) => R < 1 ? "" : T(x, y, rot, R, `<path d="M0-1Q.13-.13 1 0Q.13.13 0 1Q-.13.13-1 0Q-.13-.13 0-1Z" fill="${c}" stroke="${INK}" stroke-width="${(18 / R).toFixed(3)}" stroke-linejoin="round" paint-order="stroke"/>`);
const boule = (x: number, y: number, r: number, f: string, sw = 11) => S(`M${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}Z`, f,
  `<path d="M${x - r * 0.72} ${y + r * 0.78}Q${x + r * 0.35} ${y + r * 0.62} ${x + r * 1.05} ${y - r * 0.02}V${y + r * 1.1}H${x - r}Z" fill="${f.includes("oc") ? "#8b3df6" : "#22049a"}" opacity=".32"/>` + L(`M${x - r * 0.72} ${y - r * 0.05}Q${x - r * 0.66} ${y - r * 0.58} ${x - r * 0.16} ${y - r * 0.73}`, r * 0.13, "#fff", 'opacity=".85"'), sw);

function oeil(k: Yeux, cote: number, o: Pose) {
  const [lx, ly] = o.look ?? [0, 0], b = o.blink ?? 0, c = cote > 0 ? NOIR : INK, w = 13;
  if (k === "clin") k = cote > 0 ? "joie" : "open";
  let d = "";
  if (k === "open" || k === "grand") {
    const g = k === "grand", rx = g ? 23 : 19, ry = (g ? 31 : 27) * (1 - b * 0.92);
    d = b > 0.7 ? L("M-21 2Q0 13 21 2", w, c) : `<g transform="translate(${n(lx * 17)} ${n(ly * 14)})">${E(0, 0, rx, ry, c)}${E(-6 + lx * 3, -10 * (1 - b), g ? 9 : 8, (g ? 11 : 10) * (1 - b), "#fff")}${E(8, 12 * (1 - b), 4.5, 4.5 * (1 - b), "#c79bff")}</g>`;
  }
  if (k === "joie") d = L("M-22 9Q0 -25 22 9", w, c);
  if (k === "ferme") d = L("M-22 -2Q0 18 22 -2", w, c);
  if (k === "serre") d = L(cote < 0 ? "M-18 -17L16 0L-18 17" : "M18 -17L-16 0L18 17", w, c);
  if (k === "triste") d = E(0, 6, 17, 22, c) + E(-6, -3, 7, 8, "#fff") + L(cote < 0 ? "M-24 -26L16 -40" : "M24 -26L-16 -40", 10, c);
  if (k === "fache") d = E(0, 6, 16, 19, c) + E(-5, -1, 6, 7, "#fff") + L(cote < 0 ? "M-27 -32L20 -14" : "M27 -32L-20 -14", 13, c);
  if (k === "plisse") d = L("M-20 -3Q0 7 20 -3", w, c);
  return T(0, 0, 0, 1.3, d);
}
function bouche(k: Bouche, o: Pose) {
  const w = o.open ?? 0.6;
  let d = "";
  if (k === "sourire") d = L("M-26 2Q0 30 26 2", 11.5);
  if (k === "malin") d = L("M-20 12Q8 20 27 -3", 11.5);
  if (k === "plat") d = L("M-18 8H18", 11.5);
  if (k === "moue") d = L("M-20 12Q0 0 20 6", 11.5);
  if (k === "triste") d = L("M-22 22Q0 -2 22 22", 11.5);
  if (k === "tremble") d = L(`M-25 14Q-13 ${n(-4 + w * 10)} 0 10T25 ${n(8 + w * 4)}`, 11);
  if (k === "o") d = E(0, 12, 10 + w * 7, 12 + w * 12, INK);
  if (k === "dents") d = `<rect x="-30" y="-6" width="60" height="30" rx="11" fill="#fff" stroke="${INK}" stroke-width="10"/>${L("M-11 -4V22M11 -4V22M-28 9H28", 5)}`;
  if (k === "grand") { const h = 16 + w * 30; d = `<path d="M-30 -2Q0 5 30 -2C31 ${n(h * 0.7)} 17 ${n(h)} 0 ${n(h)}S-31 ${n(h * 0.7)} -30 -2Z" fill="${INK}" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>${E(0, h - 7, 15, Math.min(9, h * 0.24), "#ff7ab8")}`; }
  return d;
}
/** verre : contenu découpé dans le rond (x, y), rayon 80 */
const verre = (x: number, y: number, c: string) => { const i = "bv" + u++; return `<clipPath id="${i}"><circle cx="${x}" cy="${y}" r="80"/></clipPath><g clip-path="url(#${i})">${c}</g>`; };
function bras(cote: number, h: Trio, c: string, devant = false) {
  const a = devant ? (cote < 0 ? [134, 478] : [466, 478]) : cote < 0 ? [104, 452] : [496, 452], [x, y, k] = h, mx = (a[0] + x) / 2, my = (a[1] + y) / 2, dx = x - a[0], dy = y - a[1], l = Math.hypot(dx, dy) || 1;
  const d = `M${a[0]} ${a[1]}Q${n(mx + (dy / l) * k * cote * -1)} ${n(my - (dx / l) * k * cote * -1)} ${n(x)} ${n(y)}`;
  // devant le corps, un raccord couleur du corps efface le bord de l'épaule
  const raccord = devant ? `<circle cx="${a[0]}" cy="${a[1]}" r="36.5" fill="url(#${cote < 0 ? "bc" : "bf"})"/>` + L(d, 50, c, `stroke-dasharray="${n(l * 1.4)} 999" stroke-dashoffset="-24"`) : "";
  return L(d, 71) + L(d, 50, c) + raccord + E(x - 8, y - 9, 9, 7, "#fff", `opacity="${cote < 0 ? 0.75 : 0.45}"`);
}
/** Posé de travers sur l'œil droit. Repère : le centre du rond. */
const BONNET = T(0, 0, 13, 1, S("M-70 -74C-62 -142 -26 -192 30 -190C76 -188 104 -156 110 -116C92 -134 74 -138 60 -132C68 -112 71 -94 70 -74Z", "#ec2f4b", `<path d="M20 -74C40 -110 44 -150 16 -192L120 -190V-60Z" fill="#a80f33" opacity=".45"/>` + L("M-44 -104C-38 -134 -22 -156 0 -166", 11, "#ff93a4", 'opacity=".9"')) +
  L("M-72 -72Q0 -112 72 -72", 56) + L("M-72 -72Q0 -112 72 -72", 35, "#fff") + L("M-60 -68Q-24 -84 8 -85", 8, "#dcccf2") + `<circle cx="112" cy="-108" r="24" fill="#fff" stroke="${INK}" stroke-width="11"/><path d="M99 -99Q111 -88 125 -98" fill="none" stroke="#dcccf2" stroke-width="7" stroke-linecap="round"/>`);
function bino(o: Pose) {
  const sp = o.split ?? 0, g = o.lun ?? [0, 0, 0], y = o.yeux ?? "open", bl = o.joues ?? 0.6, F = (v: number, l: number) => n(v - l);
  const teinte = o.rouge ? ["#ff1f55", o.rouge] as const : o.vert ? ["#86ea1c", o.vert] as const : null;
  const rouge = teinte ? `<rect y="0" width="600" height="620" fill="${teinte[0]}" opacity="${n(teinte[1] * 100) / 100}"/>` : "";
  const f = o.fl ?? 0, d = o.fr ?? 0, bord = "C326 494 348 498 366 489C400 472 402 434 377 408C355 385 326 374 300 350Z";
  const cg = `M300 350C298 306 268 260 204 260C132 260 94 312 78 388L60 ${F(508, f)}C56 ${F(546, f)} 78 ${F(566, f)} 112 ${F(566, f)}H188C218 ${F(566, f)} 236 ${F(552, f)} 242 ${F(530, f * 0.8)}C250 ${F(506, f * 0.3)} 268 494 300 494` + bord;
  const cd = `M300 350C302 306 332 260 396 260C468 260 506 312 522 388L540 ${F(508, d)}C544 ${F(546, d)} 522 ${F(566, d)} 488 ${F(566, d)}H412C382 ${F(566, d)} 364 ${F(552, d)} 358 ${F(530, d * 0.8)}C350 ${F(506, d * 0.3)} 332 494 300 494` + bord;
  // séparé : bord intérieur arrondi, sans pointes
  const cs = cd.replace(/C\d+ [\d.]+ 332 494.*$/, "C350 506 344 490 354 468C374 438 370 410 344 392C318 376 300 372 300 350Z");
  const joue = (x: number, yy = 444) => E(x, yy, 21, 13, "#ff6fc4", `opacity="${bl}"`);
  const gauche = S(cg, "url(#bc)", `<path d="M30 600L226 420C240 460 246 500 242 600H30Z" fill="#7a26f0" opacity=".3"/><path d="M212 432C218 380 250 344 292 340L440 440V520H240Z" fill="#9a4dff" opacity=".26"/>` + rouge + L("M94 392C106 334 132 296 176 280", 17, "#fff", 'opacity=".95"') + L(`M88 ${488 - f}V${518 - f}`, 11, "#fff", 'opacity=".7"')) + joue(130);
  const droite = S(sp > 1 ? cs : cd, "url(#bf)", `<path d="M300 350C312 326 330 316 350 320C392 330 414 384 410 452L394 446Z" fill="#1d0478" opacity=".6"/><path d="M400 452C440 396 510 420 560 490V600H330L346 484Z" fill="#2404a6" opacity=".42"/>` + rouge + L("M462 286C492 308 506 346 514 390", 15, "#ffd9ff", 'opacity=".8"')) + joue(470, sp > 1 ? 430 : 444);
  const globe = (i: number) => boule(VX[i], VY, 84, i ? "url(#of)" : "url(#oc)") + (teinte ? `<circle cx="${VX[i]}" cy="${VY}" r="80" fill="${teinte[0]}" opacity="${n(teinte[1] * 70) / 100}"/>` : "");
  const cadre = (i: number, w: number, c: string) => `<circle cx="${VX[i]}" cy="${VY}" r="88" fill="none" stroke="${c}" stroke-width="${w}"/>`;
  const pd = "M271 141Q300 121 329 141", pont = sp < 3 && !o.nu ? L(pd, 31) + L(pd, 15, OR) : "";
  const pose = (c: string) => T(300 + g[0], VY + g[1], g[2], 1, `<g transform="translate(-300 ${-VY})">${c}</g>`);
  const lunette = (i: number) => o.nu ? "" : pose(`<circle cx="${VX[i]}" cy="${VY}" r="82" fill="${o.fond ?? "#fff"}" opacity="${o.fond ? 1 : i ? 0.42 : 0.12}"/>` + (o.verre ? verre(VX[i], VY, o.verre(VX[i], VY, i)) : "") + cadre(i, 31, INK) + cadre(i, 15, OR));
  const yx = (i: number) => y === "aucun" ? "" : T(VX[i] + (i ? 2 : -2), VY + 6, 0, 1.32, oeil(y, i ? 1 : -1, i && o.lookD ? { ...o, look: o.lookD } : o));
  const devant = (i: number) => o.devant ? pose(verre(VX[i], VY, o.devant(VX[i], VY, i)) + cadre(i, 31, INK) + cadre(i, 15, OR)) : "";
  const noel = (i: number) => o.noel && i ? pose(T(VX[1], VY, 0, 1, BONNET)) : "";
  const bo = T(296 + (o.mx ?? 0), 424 + (o.my ?? 0), 0, 1.35, bouche(o.bouche ?? "sourire", o)), b2 = o.duo ? T(456, 474, 0, 1.05, bouche(o.bouche ?? "sourire", o)) : "";
  const tete = (i: number) => globe(i) + lunette(i) + yx(i) + devant(i) + noel(i), bA = bras(-1, o.al ?? REPOS_G, "#e3c2ff", o.brasDevant), bB = bras(1, o.ar ?? REPOS_D, "#5a1ee8");
  const demi = (s: number, r: number, c: string) => `<g transform="translate(${n(s)} 0) rotate(${n(r)} ${s < 0 ? 170 : 430} 566)">${c}</g>`;
  const coupe = !!(sp || o.rl || o.rr);
  const corps = coupe ? demi(sp + 0.001, o.rr ?? 0, bB + droite + b2 + tete(1)) + demi(-sp - 0.001, o.rl ?? 0, bA + gauche + bo + tete(0)) + pont : droite + gauche + bo + globe(0) + globe(1) + lunette(0) + lunette(1) + pose(pont) + yx(0) + yx(1) + devant(0) + devant(1) + noel(1);
  return `<g transform="translate(${n(300 + (o.x ?? 0))} ${n(566 + (o.y ?? 0))}) rotate(${n(o.rot ?? 0)}) skewX(${n(o.pli ?? 0)}) scale(${+(o.sx ?? 1).toFixed(3)} ${+(o.sy ?? 1).toFixed(3)}) translate(-300 -566)">${coupe || o.brasDevant ? "" : bA}${coupe ? "" : bB}${corps}${o.brasDevant && !coupe ? bA : ""}${o.sur ?? ""}</g>`;
}
/** Bino entier. `p` : préfixe des dégradés posés par binoDefs(p). */
export function binoMarkup(o: Pose = {}, p = "bi") {
  u = 0;
  const y = Math.min(0, o.y ?? 0), k = 1 + y / 320, w = 232 + Math.min(90, (o.split ?? 0) * 0.8);
  return scope(E(300 + (o.x ?? 0), 574, w * k, 13 * k, "#12032e", 'opacity=".26"') + (o.avant ?? "") + bino(o) + (o.apres ?? ""), p);
}
/** Ses lunettes toutes seules, posées dans un <svg viewBox="80 66 440 220">. */
export const lunettesMarkup = () => VX.map((x) => `<circle cx="${x}" cy="${VY}" r="82" fill="#fff" opacity=".22"/>`).join("") +
  [[31, INK], [15, OR]].map(([w, c]) => VX.map((x) => `<circle cx="${x}" cy="${VY}" r="88" fill="none" stroke="${c}" stroke-width="${w}"/>`).join("") + L("M271 141Q300 121 329 141", w as number, c as string)).join("") + VX.map((x) => L(`M${x - 60} 146Q${x - 48} 122 ${x - 26} 112`, 9, "#fff", 'opacity=".8"')).join("");
