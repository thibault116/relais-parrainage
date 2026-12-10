"use client";
// Curseurs React Bits (reactbits.dev, MIT + Commons Clause) à tester sur l'accueil démo (compte admin).
// La barre « Effet souris » (dans le shadow root) choisit l'effet : 4 Glow · 5 Ghost · 6 Splash · 7 Combo (Glow + Magnet + Spotlight).
import dynamic from "next/dynamic";
import { useEffect, useState, type ComponentType } from "react";

// composants JS sans types : on accepte toutes leurs props
type AnyProps = Record<string, unknown>;
const loose = (m: { default: unknown }) => m.default as ComponentType<AnyProps>;

const GlowCursor = dynamic(() => import("../reactbits/GlowCursor").then(loose), { ssr: false });
const GhostCursor = dynamic(() => import("../reactbits/GhostCursor").then(loose), { ssr: false });
const SplashCursor = dynamic(() => import("../reactbits/SplashCursor").then(loose), { ssr: false });

const overlay = { position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 44 } as const;

function readFx() {
  try { return Number(localStorage.getItem("mentora-fx2")) || 0; } catch { return 0; }
}

export function FxCursors() {
  const [fx, setFx] = useState(0);
  const [fine, setFine] = useState(false);
  useEffect(() => {
    setFine(window.matchMedia("(hover:hover) and (pointer:fine)").matches);
    setFx(readFx());
    const onFx = (e: Event) => setFx(Number((e as CustomEvent).detail) || 0);
    window.addEventListener("mentora-fx", onFx);
    return () => window.removeEventListener("mentora-fx", onFx);
  }, []);
  if (!fine) return null;
  if (fx === 4 || fx === 7)
    return <GlowCursor color="#883af5" secondaryColor="#d06bff" intensity={fx === 7 ? 1.05 : 1.3} trailWidth={3} linger={1.4} glow={1.2} theme="dark" style={overlay} />;
  if (fx === 5)
    return <GhostCursor color="#b75cf8" size={80} trailLength={50} theme="dark" style={overlay} zIndex={44} />;
  if (fx === 6)
    return <SplashCursor colors={["#883af5", "#b75cf8", "#e4c8ff"]} rainbow={false} intensity={1.4} glow={0.35} theme="dark" zIndex={44} />;
  return null;
}
