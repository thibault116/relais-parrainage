"use client";
import { useEffect, useState } from "react";
import { answer, entries } from "@/lib/pepite/brain";
import type { ClipName } from "@/lib/pepite/motion";
import { Bino } from "./pepite";
import { BinoFete, BinoIdeeScene, BinoVide, type EmptyKind, type PartyKind } from "./bino-scenes";
import { askBinoVisit } from "./bino-visit";
import { pepiteKey } from "./companion";
import { playBino, useBinoConfig } from "./bino-config";
import { Paroles, Questions, Switch, useSave } from "./bino-reglages";
import { momentIds, moments } from "@/lib/pepite/config";
import "./studio.css";
const moods: [ClipName, string][] = [["idle", "Au calme"], ["wave", "Coucou"], ["talk", "Il parle"], ["think", "Il cherche"], ["ask", "Il se demande"], ["wink", "D’accord"], ["point", "Par là"], ["cool", "Fier de lui"], ["gagne", "Vendu"], ["danse", "Il danse"], ["cherche", "Sans lunettes"], ["happy", "Bravo"], ["laugh", "Mort de rire"], ["love", "Il adore"], ["shock", "Surpris"], ["sad", "Triste"], ["angry", "Fâché"], ["sleep", "Il dort"], ["walk", "Il marche"], ["drag", "On le soulève"], ["tournis", "La tête qui tourne"], ["malade", "Mal au ventre"], ["vomi", "Il vomit"], ["aie", "Il encaisse"], ["ko", "K.-O."]];
const vides: [EmptyKind, string][] = [["demandes", "Demandes"], ["demandes-parrain", "Demandes, côté parrain"], ["contacts", "Demandes de contact"], ["messages", "Messages"], ["notifications", "Notifications"]];
type Launch = PartyKind | "idee" | null;
const tabs = [["reglages", "Réglages"], ["questions", "Questions"], ["paroles", "Paroles"], ["essais", "Essais"]] as const;
type Tab = (typeof tabs)[number][0];
export function BinoStudio() {
  const config = useBinoConfig(true), { save, error, busy } = useSave(), [tab, setTab] = useState<Tab>("reglages");
  useEffect(() => { const read = () => { const h = location.hash.slice(1); if (tabs.some(([id]) => id === h)) setTab(h as Tab); }; read(); window.addEventListener("hashchange", read); return () => window.removeEventListener("hashchange", read); }, []);
  const open = (id: Tab) => { setTab(id); history.replaceState(history.state, "", `#${id}`); };
  const [launch, setLaunch] = useState<Launch>(null), [vide, setVide] = useState<EmptyKind>("messages");
  const close = () => setLaunch(null);
  const [mood, setMood] = useState<ClipName>("wave"), [off, setOff] = useState(false), [mentor, setMentor] = useState(false);
  useEffect(() => { try { setOff(!!JSON.parse(localStorage.getItem(pepiteKey) || "null")?.off); } catch {} }, []);
  const toggle = () => { window.dispatchEvent(new CustomEvent("mentora-pepite-off", { detail: !off })); setOff(!off); };
  return (
    <>
      <section className="ps-intro">
        <h1>Bino</h1>
        <p>Tu es le seul à le voir pour l’instant. Ici, tu décides s’il est là, ce qu’il répond et ce qu’il raconte.</p>
        <div className="at-switch" role="group" aria-label="Rubriques">{tabs.map(([id, label]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => open(id)}>{label}</button>)}</div>
      </section>
      {config === undefined && <p role="status">Je charge ses réglages…</p>}
      {config === null && <p role="alert" className="ps-error">Impossible de charger ses réglages. Recharge la page.</p>}
      {config && !config.on && tab !== "reglages" && <p className="ps-note">Bino est éteint pour tout le monde. Rallume-le dans Réglages pour l’entendre ici.</p>}
      {config && !!off && config.on && tab !== "reglages" && <p className="ps-note">Bino est caché sur cet appareil. Montre-le dans Réglages pour l’entendre ici.</p>}
      {config && tab === "reglages" && <section className="ps-block">
        <Switch on={config.on} disabled={busy} label="Bino est allumé" help="Éteint, il disparaît partout et pour tout le monde : lui, ses bulles, la visite, les pages vides et la page introuvable." onChange={(value) => void save({ action: "switch", key: "on", value })} />
        <Switch on={config.talk} disabled={busy || !config.on} label="Il parle tout seul" help="Ses petites bulles quand on le déplace, le secoue, ou qu’il ne se passe rien. Éteint, il répond seulement quand on lui écrit." onChange={(value) => void save({ action: "switch", key: "talk", value })} />
        <Switch on={!off} disabled={!config.on} label="Visible sur cet appareil" help="Ne change que ton écran, ici." onChange={toggle} />
        {error && <p role="alert" className="ps-error">{error}</p>}
        <p className="at-note">Il est partout dans l’app, accueil compris. Il ne se montre pas sur la page d’accueil du site, celle qu’on voit sans être connecté.</p>
      </section>}
      {config && tab === "questions" && <Questions config={config} />}
      {config && tab === "paroles" && <Paroles config={config} />}
      {tab === "essais" && <>
      <section className="ps-block"><h2>Ses réactions</h2>
        <p>Chaque bouton joue la vraie réaction, avec le Bino de ton écran. Tu peux aussi le secouer toi-même : garde le doigt ou la souris appuyé et fais des allers-retours rapides pendant quatre secondes. Pour le taper, clique plusieurs fois de suite sur lui ; un seul clic ouvre la discussion.</p>
        <div className="ps-moods" role="group" aria-label="Réactions à jouer">{momentIds.map((id) => <button type="button" key={id} disabled={!config?.on || off} onClick={() => playBino({ moment: id })}>{moments[id].label}</button>)}</div>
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
        <h2>Sa façon d’être</h2>
        <ul className="ps-rules">
          <li><b>Il tutoie et va droit au but.</b> Une réponse, un bouton, et c’est tout.</li>
          <li><b>Il n’invente pas.</b> S’il ne sait pas, il le dit et envoie vers l’équipe.</li>
          <li><b>Il ne promet jamais d’argent.</b> Aucun chiffre, aucun « deviens riche ».</li>
          <li><b>Il ne dérange pas.</b> De lui-même, il parle au plus une fois toutes les 40 secondes, jamais pendant que tu écris, et ne fait pas de publicité.</li>
          <li><b>Il ne demande jamais</b> un mot de passe, une carte ou un IBAN.</li>
        </ul>
      </section>
      </>}
      {tab === "questions" && <section className="ps-block">
        <h2>Ce qu’il sait déjà</h2>
        <p>Relis ses {entries.length} réponses. Pour en changer une, ajoute la même question avec ta réponse.</p>
        <div className="at-switch" role="group" aria-label="Version des réponses"><button type="button" aria-pressed={!mentor} onClick={() => setMentor(false)}>Pour un débutant</button><button type="button" aria-pressed={mentor} onClick={() => setMentor(true)}>Pour un parrain</button></div>
        <div className="ps-answers">
          {entries.map((e) => { const a = answer(e.id, mentor ? "mentor" : "beginner"); return (
            <details key={e.id}><summary>{e.q}</summary><p>{a.text}</p>{a.steps && <ol>{a.steps.map((s) => <li key={s}>{s}</li>)}</ol>}{a.links && <p className="at-note">Boutons : {a.links.map((l) => l.label).join(", ")}</p>}</details>
          ); })}
        </div>
      </section>}
    </>
  );
}
