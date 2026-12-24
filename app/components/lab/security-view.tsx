"use client";
import { useCallback, useEffect, useState } from "react";
import { labApi } from "./lab-core";
type Alarm = { id: string; trap: string; source: string; agent: string; seen: number; created_at: string };
export function SecurityView({ csp }: { csp: boolean }) {
  const [list, setList] = useState<Alarm[] | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const load = useCallback(() => labApi<{ alarms: Alarm[] }>("alarms").then((d) => { setList(d.alarms); return labApi("", { action: "alarms-read" }); }).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  async function shield(on: boolean) {
    setBusy(true);
    setError("");
    try {
      await labApi("", { action: "csp", on });
      location.reload();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="at-narrow">
      <h1>Sécurité</h1>
      {error && <p role="alert">{error}</p>}
      <section id="videur">
        <h2>Le videur du site</h2>
        <p>Imagine une liste d’invités à l’entrée. Quand une page s’ouvre, ton navigateur lance de petits programmes. Avec cette protection, il ne lance que ceux de Mentora et de Stripe. Si un pirate arrive à glisser le sien, il reste dehors.</p>
        <p className="at-status" data-on={csp || undefined}><b>{csp ? "Allumé sur cet appareil" : "Éteint sur cet appareil"}</b><button type="button" className="at-cta" disabled={busy} onClick={() => void shield(!csp)}>{csp ? "Éteindre" : "Allumer"}</button></p>
        <p className="at-note">Allume-le, utilise Mentora normalement quelques jours, puis dis-moi si une image, un paiement ou une page ne s’affiche plus. Si tout va bien, je l’allumerai pour tout le monde. Les membres ne sont pas concernés pour l’instant.</p>
      </section>
      <section id="pieges">
        <h2>Les pièges à curieux</h2>
        <p>J’ai posé deux fausses portes sur le site : une fausse sauvegarde et un faux export des membres. Elles sont vides et aucun lien n’y mène. Un membre normal ne tombe donc jamais dessus. Si quelqu’un les ouvre, c’est qu’il fouille, et un bandeau rouge te prévient.</p>
        <button type="button" className="at-cta" onClick={() => void fetch("/config-sauvegarde.json").then(() => fetch("/api/export/membres?key=mentora_export_7Qd2vXk9Lr4TzB1n")).then(load)}>Jouer le curieux</button>
        {list && (list.length ? <ul className="at-list">{list.map((a) => <li key={a.id}><div><b>{a.trap}</b><span>{new Date(a.created_at).toLocaleString("fr-FR")} · visiteur {a.source}</span><small>{a.agent}</small></div></li>)}</ul> : <p className="at-empty">Personne n’y a touché ces 30 derniers jours.</p>)}
      </section>
    </div>
  );
}
