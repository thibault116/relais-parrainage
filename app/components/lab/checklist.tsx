"use client";
import { useEffect, useState } from "react";
import { points } from "@/lib/lab/points";
import { setLabPreference } from "./lab-core";
const KEY = "mentora-lab-checked";
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
export function Checklist() {
  const [done, setDone] = useState<number[]>([]),
    [off, setOff] = useState(false),
    [mute, setMute] = useState(false);
  useEffect(() => {
    try { setDone(JSON.parse(read(KEY) || "[]")); } catch {}
    setOff(read("mentora-lab-off") === "1");
    setMute(read("mentora-lab-sound") === "0");
  }, []);
  const toggle = (n: number) => {
    const next = done.includes(n) ? done.filter((x) => x !== n) : [...done, n];
    setDone(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  return (
    <div className="at-narrow">
      <h1>À vérifier</h1>
      <p>Fais la liste une fois sur ton téléphone, une fois sur ton ordinateur : chaque appareil garde ses propres coches. Toi seul vois ces nouveautés.</p>
      <div className="at-switch" role="group" aria-label="Version affichée">
        <button type="button" aria-pressed={!off} onClick={() => { setOff(false); setLabPreference("off", false); }}>Nouvelle version</button>
        <button type="button" aria-pressed={off} onClick={() => { setOff(true); setLabPreference("off", true); }}>Version des membres</button>
      </div>
      <div className="at-switch" role="group" aria-label="Sons">
        <button type="button" aria-pressed={!mute} onClick={() => { setMute(false); setLabPreference("sound", true); }}>Sons activés</button>
        <button type="button" aria-pressed={mute} onClick={() => { setMute(true); setLabPreference("sound", false); }}>Sons coupés</button>
      </div>
      <p role="status">{done.length} sur {points.length} vérifiés sur cet appareil</p>
      <ol className="at-points">
        {points.map((p) => (
          <li key={p.n} data-done={done.includes(p.n) || undefined}>
            <input type="checkbox" id={`point-${p.n}`} checked={done.includes(p.n)} onChange={() => toggle(p.n)} />
            <div>
              <h3><label htmlFor={`point-${p.n}`}>{p.n}. {p.title}</label></h3>
              <p>{p.steps}</p>
              {p.phone && <p><b>Téléphone :</b> {p.phone}</p>}
              {p.pc && <p><b>PC :</b> {p.pc}</p>}
              <p><b>Tu dois voir :</b> {p.expect}</p>
              {p.you && <p className="at-you">{p.you}</p>}
              {p.href && p.href !== "/atelier" && <a className="at-link" href={p.href}>Ouvrir</a>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
