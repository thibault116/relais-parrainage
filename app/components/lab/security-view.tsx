"use client";
import { useCallback, useEffect, useState } from "react";
import { labApi } from "./lab-core";
type Alarm = { id: string; trap: string; source: string; agent: string; seen: number; created_at: string };
export function SecurityView() {
  const [list, setList] = useState<Alarm[] | null>(null),
    [error, setError] = useState("");
  const load = useCallback(() => labApi<{ alarms: Alarm[] }>("alarms").then((d) => { setList(d.alarms); return labApi("", { action: "alarms-read" }); }).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      {error && <p role="alert" className="es-error">{error}</p>}
      <div className="es-two">
      <section className="es-card" id="videur">
        <h2>Le videur du site</h2>
        <p>Il est allumé pour tout le monde. Quand une page s’ouvre, le navigateur ne lance que les programmes de Mentora et de Stripe. Si un pirate arrive à glisser le sien, il reste dehors.</p>
        <p className="es-note">Une image, un paiement ou une page ne s’affiche plus ? Dis-moi où : je corrigerai la liste.</p>
      </section>
      <section className="es-card" id="pieges">
        <h2>Les pièges à curieux</h2>
        <p>Deux fausses portes sont posées sur le site : une fausse sauvegarde et un faux export des membres. Elles sont vides et aucun lien n’y mène. Un membre normal ne tombe donc jamais dessus. Si quelqu’un les ouvre, c’est qu’il fouille, et un bandeau rouge te prévient, toi seul.</p>
        <button type="button" className="es-btn" onClick={() => void fetch("/config-sauvegarde.json").then(() => fetch("/api/export/membres?key=mentora_export_7Qd2vXk9Lr4TzB1n")).then(load)}>Jouer le curieux</button>
        {list && (list.length ? <ul className="es-list">{list.map((a) => <li key={a.id}><div><b>{a.trap}</b><span>{new Date(a.created_at).toLocaleString("fr-FR")} · visiteur {a.source}</span><small>{a.agent}</small></div></li>)}</ul> : <p className="es-note">Personne n’y a touché ces 30 derniers jours.</p>)}
      </section>
      </div>
    </>
  );
}
