"use client";
// Les portes de Bino : son code se charge à part, et l'écran habituel (children) reste là s'il est éteint.
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { useBinoConfig } from "./bino-config";
import type { EmptyKind } from "./bino-scenes";
const Vide = dynamic(() => import("./bino-scenes").then((m) => m.BinoVide), { ssr: false });
const Guide = dynamic(() => import("./bino-scenes").then((m) => m.BinoGuideCard), { ssr: false });
const Perdu = dynamic(() => import("./bino-scenes").then((m) => m.BinoPerdu), { ssr: false });
/** Vrai quand Bino est allumé. Dans la démo de l’accueil public, il n’est jamais là. undefined : pas encore su. */
export function useBino(wanted = true): boolean | undefined {
  const [demo, setDemo] = useState<boolean>();
  useEffect(() => setDemo(window.name === "mentora-demo"), []);
  const config = useBinoConfig(wanted && demo === false);
  return demo === undefined || (!demo && config === undefined) ? undefined : !demo && !!config?.on;
}
export function BinoEmpty({ kind, children }: { kind: EmptyKind; children: ReactNode }) { return useBino() ? <Vide kind={kind} /> : <>{children}</>; }
export function BinoGuide({ index, last }: { index: number; last: number }) { return useBino() ? <span className="bino-guide" data-first={index === 0 || undefined}><Guide index={index} last={last} /></span> : null; }
/** Le temps de savoir, on laisse la page vide plutôt que de montrer un écran puis l’autre. */
export function BinoLost({ children }: { children: ReactNode }) { const bino = useBino(); return bino === undefined ? <main style={{ minHeight: "100dvh" }} /> : bino ? <Perdu /> : <>{children}</>; }
