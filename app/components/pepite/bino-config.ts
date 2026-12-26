"use client";
// Les réglages de Bino côté navigateur : demandés une seule fois, et seulement par le compte principal.
import { useEffect, useSyncExternalStore } from "react";
import type { BinoConfig, Moment } from "@/lib/pepite/config";
/** undefined : en cours. null : indisponible, Bino reste caché. */
let config: BinoConfig | null | undefined, asked = false;
const listeners = new Set<() => void>();
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export function setBinoConfig(next: BinoConfig | null) { config = next; for (const f of listeners) f(); }
export function useBinoConfig(owner: boolean) {
  const value = useSyncExternalStore(listen, () => config, () => undefined);
  useEffect(() => {
    if (!owner || asked) return;
    asked = true;
    void fetch("/api/admin/bino", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => setBinoConfig(d?.config ?? null)).catch(() => { asked = false; setBinoConfig(null); });
  }, [owner]);
  return owner ? value : null;
}
/** Vrai dans l'app. L'accueil public, lui, partage la même adresse « / ». */
let inApp = false;
export function markInApp(value: boolean) { inApp = value; for (const f of listeners) f(); }
export const useInApp = () => useSyncExternalStore(listen, () => inApp, () => false);
/** Demande au Bino affiché à l'écran de jouer un moment, avec une phrase précise ou non. */
export const PLAY = "mentora-bino-joue";
export type Play = { moment: Moment; text?: string };
export const playBino = (detail: Play) => window.dispatchEvent(new CustomEvent<Play>(PLAY, { detail }));
