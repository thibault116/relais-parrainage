"use client";
// Les portes de Bino : son code n'est chargé que pour le compte principal. Les membres gardent l'écran habituel (children).
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { useOwnerPreview } from "../owner-preview";
import { useBinoConfig } from "./bino-config";
import type { EmptyKind } from "./bino-scenes";
const Vide = dynamic(() => import("./bino-scenes").then((m) => m.BinoVide), { ssr: false });
const Guide = dynamic(() => import("./bino-scenes").then((m) => m.BinoGuideCard), { ssr: false });
const Perdu = dynamic(() => import("./bino-scenes").then((m) => m.BinoPerdu), { ssr: false });
/** Dans la démo de l’accueil public, ou quand Bino est éteint, on garde l’écran des membres. */
function useBino() {
  const owner = useOwnerPreview(), [demo, setDemo] = useState(false);
  useEffect(() => setDemo(window.name === "mentora-demo"), []);
  const active = owner && !demo, config = useBinoConfig(active);
  return active && !!config?.on;
}
export function BinoEmpty({ kind, children }: { kind: EmptyKind; children: ReactNode }) { return useBino() ? <Vide kind={kind} /> : <>{children}</>; }
export function BinoGuide({ index, last }: { index: number; last: number }) { return useBino() ? <span className="bino-guide" data-first={index === 0 || undefined}><Guide index={index} last={last} /></span> : null; }
export function BinoLost({ children }: { children: ReactNode }) { return useBino() ? <Perdu /> : <>{children}</>; }
