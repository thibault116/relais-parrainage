"use client";
// Curseur Glow (React Bits, reactbits.dev, MIT + Commons Clause) sur l'accueil démo (compte admin), sur ordinateur uniquement.
import dynamic from "next/dynamic";
import { useEffect, useState, type ComponentType } from "react";

// composant JS sans types : on accepte toutes ses props
type AnyProps = Record<string, unknown>;
const GlowCursor = dynamic(() => import("../reactbits/GlowCursor").then((m: { default: unknown }) => m.default as ComponentType<AnyProps>), { ssr: false });

const overlay = { position: "fixed", inset: 0, width: "100vw", height: "100vh", pointerEvents: "none", zIndex: 44 } as const;

export function FxCursors() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    setFine(window.matchMedia("(hover:hover) and (pointer:fine)").matches);
    try { localStorage.removeItem("mentora-fx2"); } catch {}
  }, []);
  if (!fine) return null;
  return <GlowCursor color="#883af5" secondaryColor="#d06bff" intensity={1.3} trailWidth={3} linger={1.4} glow={1.2} theme="dark" style={overlay} />;
}
