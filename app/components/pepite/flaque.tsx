"use client";
// Le vomi géant : il gicle de sa bouche vers l'écran, le recouvre presque, puis coule et disparaît. Il ne bloque aucun clic.
import { useEffect, useRef } from "react";
import { calm } from "../lab/lab-core";
const VERT = "#a9dc3a", CLAIR = "#e4ff9a", FONCE = "#86b821", ENCRE = "#2a0a5c", OR = "#ffc93d", TAU = Math.PI * 2;
const lim = (k: number) => Math.max(0, Math.min(1, k)), out = (k: number) => 1 - (1 - k) ** 3;
export function Flaque({ x, y, onEnd }: { x: number; y: number; onEnd: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), end = useRef(onEnd);
  useEffect(() => { end.current = onEnd; });
  useEffect(() => {
    const el = canvas.current, c = el?.getContext("2d");
    if (!el || !c) return;
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), still = calm();
    el.width = W * dpr; el.height = H * dpr;
    const R = Math.max(46, Math.min(120, Math.sqrt(W * H) / 9)), far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
    const blobs: { x: number; y: number; r: number; at: number; fall: number; lag: number; extra: number }[] = [];
    for (let row = 0, py = 0; py < H + R; row++, py += R * 1.05)
      for (let px = row % 2 ? R * 0.6 : 0; px < W + R; px += R * 1.2) {
        const bord = px < R || px > W - R || py < R || py > H - R;
        // Quelques trous, surtout vers les bords : on devine encore la page derrière.
        if (Math.random() < (bord ? 0.24 : 0.05)) continue;
        const bx = px + (Math.random() - 0.5) * R * 0.6, by = py + (Math.random() - 0.5) * R * 0.6;
        blobs.push({ x: bx, y: by, r: R * (0.72 + Math.random() * 0.4), at: (Math.hypot(bx - x, by - y) / far) * 480 + Math.random() * 90, fall: 1500 + Math.random() * 800, lag: 260 + Math.random() * 620, extra: Math.random() });
      }
    let raf = 0, start = 0, timer: ReturnType<typeof setTimeout>;
    const chute = (ms: number) => (ms <= 0 ? 0 : (H * 1.35 + R * 2) * (ms / 1700) ** 2);
    const frame = (t: number) => {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.lineCap = "round";
      const vus = blobs.flatMap((b) => {
        const k = lim((t - b.at) / 260);
        if (!k) return [];
        const e = out(k), fluage = Math.max(0, t - 700) * 0.014 * (0.4 + b.extra), base = y + (b.y - y) * e + fluage;
        const haut = base + chute(t - b.fall - b.lag), bas = base + chute(t - b.fall);
        if (haut - b.r > H + 10) return [];
        // Plus la coulure s'étire, plus elle s'affine.
        return [{ ...b, x: x + (b.x - x) * e, haut, bas: Math.min(bas, H + b.r * 2) + 0.01, r: b.r * (0.25 + 0.75 * e) * (1 + Math.sin(Math.PI * k) * 0.15) * (1 - 0.5 * lim((bas - haut) / H)) }];
      });
      const trait = (couleur: string, plus: number) => { c.strokeStyle = couleur; for (const b of vus) { c.lineWidth = b.r * 2 + plus; c.beginPath(); c.moveTo(b.x, b.haut); c.lineTo(b.x, b.bas); c.stroke(); } };
      // Tout le contour d'abord, tout le vert ensuite : les taches se fondent en une seule.
      trait(ENCRE, 12); trait(VERT, 0);
      for (const b of vus) {
        if (b.extra < 0.3) { c.fillStyle = FONCE; c.beginPath(); c.ellipse(b.x + b.r * 0.2, b.bas + b.r * 0.1, b.r * 0.2, b.r * 0.14, 0.4, 0, TAU); c.fill(); }
        if (b.extra > 0.4) { c.strokeStyle = CLAIR; c.lineWidth = b.r * 0.13; c.beginPath(); c.arc(b.x, b.haut, b.r * 0.62, Math.PI * 1.02, Math.PI * 1.42); c.stroke(); }
        if (b.extra > 0.88) { c.fillStyle = OR; c.strokeStyle = ENCRE; c.lineWidth = 5; c.beginPath(); c.arc(b.x, b.bas, R * 0.24, 0, TAU); c.fill(); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.bas, R * 0.13, 0.7, TAU - 0.7); c.stroke(); }
      }
      return vus.length > 0 || t < 700;
    };
    if (still) { frame(1000); timer = setTimeout(() => end.current(), 2200); return () => clearTimeout(timer); }
    const loop = (now: number) => { start ||= now; if (frame(now - start)) raf = requestAnimationFrame(loop); else end.current(); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [x, y]);
  return <canvas ref={canvas} className="pep-flaque" aria-hidden="true" />;
}
