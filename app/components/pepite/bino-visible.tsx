"use client";
// Paramètres → Général : chaque membre peut cacher Bino sur son appareil.
import { useEffect, useState } from "react";
import { useBino } from "./bino-gate";
export function BinoVisible() {
  const bino = useBino(), [on, setOn] = useState(true);
  useEffect(() => { try { setOn(!JSON.parse(localStorage.getItem("mentora-pepite") || "null")?.off); } catch {} }, []);
  if (!bino) return null;
  return (
    <section className="verification-panel">
      <h2>Bino</h2>
      <label className="email-choice">
        <input type="checkbox" checked={on} onChange={(e) => { setOn(e.target.checked); window.dispatchEvent(new CustomEvent("mentora-pepite-off", { detail: !e.target.checked })); }} />
        Afficher Bino, l’aide de Mentora
      </label>
      <p className="small-text">Ce choix est conservé sur cet appareil.</p>
    </section>
  );
}
