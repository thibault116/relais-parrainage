"use client";
import type { AnimationEvent } from "react";
import "./credit-coin.css";
import { serviceCreditLabel } from "@/lib/monetization/catalog";

/** Toutes les pièces partent du même instant : elles bougent ensemble, quel que soit le moment où elles s’affichent. */
function together(e: AnimationEvent<HTMLElement>) {
  for (const a of e.currentTarget.getAnimations({ subtree: true })) a.startTime = 0;
}
/** La Pièce Mentora. Sa taille vient du CSS ; l’image s’adapte toute seule. */
export function CreditCoin({ small = false, inline = false }: { small?: boolean; inline?: boolean }) {
  return (
    <span
      className={`mentora-credit-coin ${small ? "small" : ""} ${inline ? "inline" : ""}`}
      onAnimationStart={together}
      {...(inline ? { "aria-hidden": true } : { role: "img", "aria-label": "Crédits Mentora" })}
    />
  );
}
/** L’image d’un pack, du petit tas (0) à la caisse qui déborde (3). */
export function PackArt({ level }: { level: number }) {
  return <span className={`pack-art pack-art-${Math.min(4, Math.max(1, level + 1))}`} onAnimationStart={together} aria-hidden="true" />;
}

/** Un prix en crédits, avec la pièce devant. */
export function CreditPrice({ credits }: { credits: number }) {
  return <>{credits > 0 && <CreditCoin inline />}{serviceCreditLabel(credits)}</>;
}
