"use client";
import { useEffect, useState } from "react";
import { answer, entries } from "@/lib/pepite/brain";
import type { ClipName } from "@/lib/pepite/motion";
import { Pepite } from "./pepite";
import { pepiteKey } from "./companion";
import "./studio.css";
const moods: [ClipName, string][] = [["idle", "Au calme"], ["wave", "Coucou"], ["talk", "Il parle"], ["think", "Il cherche"], ["ask", "Il se demande"], ["wink", "D’accord"], ["point", "Par là"], ["gem", "Pépite trouvée"], ["happy", "Bravo"], ["laugh", "Mort de rire"], ["love", "Il adore"], ["shock", "Surpris"], ["sad", "Triste"], ["angry", "Fâché"], ["sleep", "Il dort"], ["walk", "Il marche"], ["drag", "On le soulève"]];
export function PepiteStudio() {
  const [mood, setMood] = useState<ClipName>("wave"), [off, setOff] = useState(false), [mentor, setMentor] = useState(false);
  useEffect(() => { try { setOff(!!JSON.parse(localStorage.getItem(pepiteKey) || "null")?.off); } catch {} }, []);
  const toggle = () => { window.dispatchEvent(new CustomEvent("mentora-pepite-off", { detail: !off })); setOff(!off); };
  return (
    <>
      <section className="ps-top">
        <div className="ps-stage"><Pepite mood={mood} follow label="Pépite, la mascotte de Mentora" /></div>
        <div>
          <h1>Pépite</h1>
          <p>Dans la revente, une pépite, c’est la bonne trouvaille que personne n’avait vue. Son corps est une moitié du M de Mentora. L’autre moitié, c’est le membre qu’il aide.</p>
          <p>Il porte une étiquette de prix sur la tête : elle montre ce qu’il est en train de faire.</p>
          <div className="ps-moods" role="group" aria-label="Humeurs">{moods.map(([id, label]) => <button type="button" key={id} aria-pressed={mood === id} onClick={() => setMood(id)}>{label}</button>)}</div>
        </div>
      </section>
      <section className="ps-block">
        <h2>Sur le site</h2>
        <p>Il est visible sur toutes les pages, pour ton compte seulement. Clique dessus pour lui parler, glisse-le pour le déplacer, lance-le pour le faire rebondir. Lâché tout au bord de l’écran, il se range et ne laisse dépasser que la moitié.</p>
        <button type="button" className="at-cta" aria-pressed={!off} onClick={toggle}>{off ? "Montrer Pépite sur cet appareil" : "Cacher Pépite sur cet appareil"}</button>
      </section>
      <section className="ps-block">
        <h2>Sa façon d’être</h2>
        <ul className="ps-rules">
          <li><b>Il tutoie et va droit au but.</b> Une réponse, un bouton, et c’est tout.</li>
          <li><b>Il n’invente pas.</b> S’il ne sait pas, il le dit et envoie vers l’équipe.</li>
          <li><b>Il ne promet jamais d’argent.</b> Aucun chiffre, aucun « deviens riche ».</li>
          <li><b>Il ne dérange pas.</b> Pas de bulle qui s’ouvre toute seule, pas de publicité.</li>
          <li><b>Il ne demande jamais</b> un mot de passe, une carte ou un IBAN.</li>
        </ul>
      </section>
      <section className="ps-block">
        <h2>Ce qu’il sait dire</h2>
        <p>Relis ses {entries.length} réponses. Une phrase ne te plaît pas ? Copie-la et dis-moi quoi mettre à la place.</p>
        <div className="at-switch" role="group" aria-label="Version des réponses"><button type="button" aria-pressed={!mentor} onClick={() => setMentor(false)}>Pour un débutant</button><button type="button" aria-pressed={mentor} onClick={() => setMentor(true)}>Pour un parrain</button></div>
        <div className="ps-answers">
          {entries.map((e) => { const a = answer(e.id, mentor ? "mentor" : "beginner"); return (
            <details key={e.id}><summary>{e.q}</summary><p>{a.text}</p>{a.steps && <ol>{a.steps.map((s) => <li key={s}>{s}</li>)}</ol>}{a.links && <p className="at-note">Boutons : {a.links.map((l) => l.label).join(", ")}</p>}</details>
          ); })}
        </div>
      </section>
    </>
  );
}
