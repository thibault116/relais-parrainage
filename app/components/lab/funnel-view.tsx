"use client";
import { useEffect, useState } from "react";
import { labApi } from "./lab-core";
type Step = { label: string; n: number };
const periods: [number, string][] = [[30, "30 jours"], [90, "90 jours"], [0, "Depuis le début"]];
export function FunnelView() {
  const [days, setDays] = useState(30), [steps, setSteps] = useState<Step[] | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setError(""); setSteps(null);
    labApi<{ steps: Step[] }>(`funnel&days=${days}`).then((d) => { if (live) setSteps(d.steps); }).catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [days]);
  const first = steps?.[0].n ?? 0;
  return (
    <section className="es-card">
      <div className="es-title"><h2>Où les inscrits s’arrêtent</h2>
        <div className="es-seg" role="group" aria-label="Période">{periods.map(([d, l]) => <button type="button" key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{l}</button>)}</div></div>
      <p>Comptes créés sur la période, hors administrateurs. Chaque barre compte les personnes ayant fait l’étape au moins une fois.</p>
      {error && <p role="alert" className="es-error">{error}</p>}
      {!steps && !error && <p role="status">Je compte…</p>}
      {steps && <ol className="es-funnel">{steps.map((s) => <li key={s.label}><span>{s.label}</span><i><b style={{ width: `${first ? (s.n / first) * 100 : 0}%` }} /></i><strong>{s.n}{first > 0 && <small> · {Math.round((s.n / first) * 100)} %</small>}</strong></li>)}</ol>}
      <p className="es-note">Les étapes ne se suivent pas toujours : un parrain n’achète pas forcément de crédits. Les visiteurs qui repartent sans créer de compte ne sont pas comptés, car il faudrait mesurer tout le monde.</p>
    </section>
  );
}
