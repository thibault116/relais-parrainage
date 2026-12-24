"use client";
import { useCallback, useEffect, useState } from "react";
import { RealSite } from "./atelier-nav";
import { labApi } from "./lab-core";
type Alarm = { id: string; trap: string; source: string; agent: string; seen: number; created_at: string };
export function SecurityView({ csp }: { csp: boolean }) {
  const [list, setList] = useState<Alarm[] | null>(null),
    [error, setError] = useState("");
  const load = useCallback(() => labApi<{ alarms: Alarm[] }>("alarms").then((d) => { setList(d.alarms); return labApi("", { action: "alarms-read" }); }).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  return (
    <div className="at-narrow">
      <h1>Sécurité</h1>
      <h2>Pièges à curieux</h2>
      <p>Une fausse sauvegarde et un faux export traînent sur le site. Ils n’ouvrent rien. Personne n’a de raison d’y aller : chaque passage est donc suspect et s’affiche ici, pour toi seulement.</p>
      <button type="button" className="at-cta" onClick={() => void fetch("/config-sauvegarde.json").then(() => fetch("/api/export/membres?key=mentora_export_7Qd2vXk9Lr4TzB1n")).then(load)}>Déclencher une alerte d’essai</button>
      {error && <p role="alert">{error}</p>}
      {list && (list.length ? <ul className="at-list">{list.map((a) => <li key={a.id}><div><b>{a.trap}</b><span>{new Date(a.created_at).toLocaleString("fr-FR")} · visiteur {a.source}</span><small>{a.agent}</small></div></li>)}</ul> : <p className="at-empty">Aucun passage sur les 30 derniers jours.</p>)}
      <h2>Protection des pages (CSP)</h2>
      <p>{csp ? "Active sur cet appareil : seuls les scripts de Mentora et de Stripe peuvent s’exécuter." : "Pas encore active sur cet appareil. Recharge cette page une fois."}</p>
      <h2>Contre les faux sites</h2>
      <RealSite />
      <p className="at-note">Ce message s’affiche aussi dans ta fenêtre de connexion, quand tu te déconnectes sur cet appareil.</p>
    </div>
  );
}
