"use client";
import { useEffect, useState } from "react";
import { points } from "@/lib/lab/points";
import { setLabPreference } from "./lab-core";
const KEY = "mentora-lab-checked";
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
export function Checklist() {
  const [done, setDone] = useState<number[]>([]),
    [off, setOff] = useState(false);
  useEffect(() => {
    try { setDone(JSON.parse(read(KEY) || "[]")); } catch {}
    setOff(read("mentora-lab-off") === "1");
  }, []);
  const toggle = (n: number) => {
    const next = done.includes(n) ? done.filter((x) => x !== n) : [...done, n];
    setDone(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  return (
    <div className="at-narrow">
      <h1>À vérifier</h1>
      <p>Toi seul vois ces nouveautés. Coche ce qui te plaît : chaque appareil garde ses propres coches.</p>
      <div className="at-switch" role="group" aria-label="Version affichée">
        <button type="button" aria-pressed={!off} onClick={() => { setOff(false); setLabPreference("off", false); }}>Nouvelle version</button>
        <button type="button" aria-pressed={off} onClick={() => { setOff(true); setLabPreference("off", true); }}>Version des membres</button>
      </div>
      <p role="status">{points.filter((p) => !p.paused && done.includes(p.n)).length} sur {points.filter((p) => !p.paused).length} vérifiés sur cet appareil</p>
      <ol className="at-points">
        {points.map((p) => (
          <li key={p.n} data-done={done.includes(p.n) || undefined}>
            {p.paused ? <span aria-hidden="true" /> : <input type="checkbox" id={`point-${p.n}`} checked={done.includes(p.n)} onChange={() => toggle(p.n)} />}
            <div>
              <h3>{p.paused ? <>{p.n}. {p.title} <small>en pause</small></> : <label htmlFor={`point-${p.n}`}>{p.n}. {p.title}</label>}</h3>
              <p>{p.why}</p>
              <p><b>À faire :</b> {p.steps}</p>
              {p.phone && <p><b>Téléphone :</b> {p.phone}</p>}
              {p.pc && <p><b>PC :</b> {p.pc}</p>}
              <p><b>Tu dois voir :</b> {p.expect}</p>
              <a className="at-link" href={p.href} {...(p.href.startsWith("https") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>Ouvrir</a>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
