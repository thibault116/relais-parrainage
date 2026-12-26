"use client";
// Le cadre des écrans Atelier et Bino, dans l'espace administrateur : titre, rubriques, contenu.
import { useEffect, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import "@/app/atelier/atelier.css";
export type Onglet<T extends string> = readonly [id: T, label: string, icon: LucideIcon];
/** La rubrique ouverte, gardée dans l'adresse : recharger la page ou revenir en arrière garde sa place. */
export function useOnglet<T extends string>(tabs: readonly Onglet<T>[]) {
  const read = () => { const v = new URLSearchParams(location.search).get("onglet"); return tabs.find(([id]) => id === v)?.[0] ?? tabs[0][0]; };
  const [tab, setTab] = useState<T>(read);
  useEffect(() => { const back = () => setTab(read()); window.addEventListener("popstate", back); return () => window.removeEventListener("popstate", back); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const open = (id: T) => {
    setTab(id);
    const url = new URL(location.href); url.searchParams.set("onglet", id);
    history.replaceState(history.state, "", url);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  return [tab, open] as const;
}
export function Espace<T extends string>({ title, intro, tabs, tab, onTab, children }: { title: string; intro: string; tabs: readonly Onglet<T>[]; tab: T; onTab: (id: T) => void; children: ReactNode }) {
  return (
    <div className="es">
      <header className="es-head"><h1>{title}</h1><p>{intro}</p></header>
      <nav className="es-nav" aria-label={`Rubriques ${title}`} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(([id, label, Icon]) => <button type="button" key={id} aria-current={tab === id ? "page" : undefined} onClick={() => onTab(id)}><Icon size={20} /><span>{label}</span></button>)}
      </nav>
      <div className="es-body">{children}</div>
    </div>
  );
}
