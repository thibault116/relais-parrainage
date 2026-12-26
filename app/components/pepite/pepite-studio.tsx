"use client";
import { useEffect, useState } from "react";
import { answer, entries } from "@/lib/pepite/brain";
import type { ClipName } from "@/lib/pepite/motion";
import { Bino } from "./pepite";
import { BinoFete, BinoIdeeScene, BinoVide, type EmptyKind, type PartyKind } from "./bino-scenes";
import { askBinoVisit } from "./bino-visit";
import { pepiteKey } from "./companion";
import "./studio.css";
const moods: [ClipName, string][] = [["idle", "Au calme"], ["wave", "Coucou"], ["talk", "Il parle"], ["think", "Il cherche"], ["ask", "Il se demande"], ["wink", "D’accord"], ["point", "Par là"], ["cool", "Fier de lui"], ["gagne", "Vendu"], ["danse", "Il danse"], ["cherche", "Sans lunettes"], ["happy", "Bravo"], ["laugh", "Mort de rire"], ["love", "Il adore"], ["shock", "Surpris"], ["sad", "Triste"], ["angry", "Fâché"], ["sleep", "Il dort"], ["walk", "Il marche"], ["drag", "On le soulève"]];
const vides: [EmptyKind, string][] = [["demandes", "Demandes"], ["demandes-parrain", "Demandes, côté parrain"], ["messages", "Messages"], ["notifications", "Notifications"]];
type Launch = PartyKind | "idee" | null;
export function BinoStudio() {
  const [launch, setLaunch] = useState<Launch>(null), [vide, setVide] = useState<EmptyKind>("demandes");
  const close = () => setLaunch(null);
  const [mood, setMood] = useState<ClipName>("wave"), [off, setOff] = useState(false), [mentor, setMentor] = useState(false);
  useEffect(() => { try { setOff(!!JSON.parse(localStorage.getItem(pepiteKey) || "null")?.off); } catch {} }, []);
  const toggle = () => { window.dispatchEvent(new CustomEvent("mentora-pepite-off", { detail: !off })); setOff(!off); };
  return (
    <>
      <section className="ps-intro">
        <h1>Bino</h1>
        <p>Cinq scènes à lancer. Tu es le seul à les voir, et les essais ne changent rien à tes demandes ni à tes avis.</p>
      </section>
      <ol className="ps-tests">
        <li>
          <div><h2>Les pages vides</h2><p>Bino dit quoi faire ensuite. Sur ton compte, il apparaît dès qu’une de ces pages est vide.</p>
            <div className="ps-moods" role="group" aria-label="Page vide à voir">{vides.map(([id, label]) => <button type="button" key={id} aria-pressed={vide === id} onClick={() => setVide(id)}>{label}</button>)}</div></div>
          <div className="ps-live"><BinoVide key={vide} kind={vide} /></div>
        </li>
        <li><div><h2>La visite guidée</h2><p>Il accueille un nouveau et lui montre le site étape par étape. La visite s’ouvre sur ton vrai compte.</p>
          <div className="ps-go"><button type="button" onClick={() => askBinoVisit("beginner")}>Visite d’un débutant</button><button type="button" onClick={() => askBinoVisit("mentor")}>Visite d’un parrain</button></div></div></li>
        <li><div><h2>La page introuvable</h2><p>Bino a perdu ses lunettes. Touche-les pour les lui rendre.</p>
          <div className="ps-go"><a href="/page-introuvable">Ouvrir une page qui n’existe pas</a></div></div></li>
        <li><div><h2>Les bons moments</h2><p>Il fête ce qui compte, une seule fois.</p>
          <div className="ps-go"><button type="button" onClick={() => setLaunch("premiere")}>Première prestation</button><button type="button" onClick={() => setLaunch("avis")}>Avis reçu</button><button type="button" onClick={() => setLaunch("palier")}>Palier de fidélité</button></div></div></li>
        <li><div><h2>Parrain et débutant</h2><p>Ses deux moitiés se séparent pour montrer qui fait quoi.</p>
          <div className="ps-go"><button type="button" onClick={() => setLaunch("idee")}>Voir Bino se séparer</button></div></div></li>
      </ol>
      {launch === "idee" ? <BinoIdeeScene onClose={close} /> : launch && <BinoFete key={launch} kind={launch} onClose={close} />}
      <section className="ps-top">
        <div className="ps-stage"><Bino mood={mood} follow label="Bino, la mascotte de Mentora" /></div>
        <div>
          <h2>Ses humeurs</h2>
          <p>Bino, comme binôme et binocles. Sa moitié claire est le débutant, sa moitié foncée est le parrain.</p>
          <div className="ps-moods" role="group" aria-label="Humeurs">{moods.map(([id, label]) => <button type="button" key={id} aria-pressed={mood === id} onClick={() => setMood(id)}>{label}</button>)}</div>
        </div>
      </section>
      <section className="ps-block">
        <h2>Sur le site</h2>
        <p>Il est visible sur toutes les pages, pour ton compte seulement. Clique dessus pour lui parler, glisse-le pour le déplacer, lance-le pour le faire rebondir. Lâché tout au bord de l’écran, il se range et ne laisse dépasser que la moitié.</p>
        <button type="button" className="at-cta" aria-pressed={!off} onClick={toggle}>{off ? "Montrer Bino sur cet appareil" : "Cacher Bino sur cet appareil"}</button>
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
