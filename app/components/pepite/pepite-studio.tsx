"use client";
import { useEffect, useState } from "react";
import { MessageCircleQuestion, Play, Quote, SlidersHorizontal } from "lucide-react";
import type { ClipName } from "@/lib/pepite/motion";
import { Bino } from "./pepite";
import { BinoFete, BinoIdeeScene, BinoVide, type EmptyKind, type PartyKind } from "./bino-scenes";
import { askBinoVisit } from "./bino-visit";
import { pepiteKey } from "./companion";
import { playBino, useBinoConfig } from "./bino-config";
import { Paroles, Reponses, Switch, useSave } from "./bino-reglages";
import { Espace, useOnglet, type Onglet } from "../lab/atelier-nav";
import { momentGroups, moments } from "@/lib/pepite/config";
import "./studio.css";
const moods: [ClipName, string][] = [["idle", "Au calme"], ["wave", "Coucou"], ["talk", "Il parle"], ["think", "Il cherche"], ["ask", "Il se demande"], ["wink", "D’accord"], ["point", "Par là"], ["cool", "Fier de lui"], ["gagne", "Vendu"], ["danse", "Il danse"], ["cherche", "Sans lunettes"], ["happy", "Bravo"], ["laugh", "Mort de rire"], ["love", "Il adore"], ["shock", "Surpris"], ["sad", "Triste"], ["angry", "Fâché"], ["sleep", "Il dort"], ["walk", "Il marche"], ["drag", "On le soulève"], ["tournis", "La tête qui tourne"], ["malade", "Mal au ventre"], ["vomi", "Il vomit"], ["aie", "Il encaisse"], ["ko", "K.-O."]];
const vides: [EmptyKind, string][] = [["demandes", "Demandes"], ["demandes-parrain", "Demandes, côté parrain"], ["contacts", "Demandes de contact"], ["messages", "Messages"], ["notifications", "Notifications"]];
type Launch = PartyKind | "idee" | null;
const tabs: readonly Onglet<"reglages" | "reponses" | "phrases" | "essais">[] = [["reglages", "Réglages", SlidersHorizontal], ["reponses", "Réponses", MessageCircleQuestion], ["phrases", "Phrases", Quote], ["essais", "Essais", Play]];
export function BinoStudio() {
  const config = useBinoConfig(true), { save, error, busy } = useSave(), [tab, open] = useOnglet(tabs);
  const [launch, setLaunch] = useState<Launch>(null), [vide, setVide] = useState<EmptyKind>("messages");
  const close = () => setLaunch(null);
  const [mood, setMood] = useState<ClipName>("wave"), [off, setOff] = useState(false);
  useEffect(() => { try { setOff(!!JSON.parse(localStorage.getItem(pepiteKey) || "null")?.off); } catch {} }, []);
  const toggle = () => { window.dispatchEvent(new CustomEvent("mentora-pepite-off", { detail: !off })); setOff(!off); };
  return (
    <Espace title="Bino" intro="Tous les membres connectés le voient. Ici, tu décides s’il est là, ce qu’il répond et ce qu’il raconte." tabs={tabs} tab={tab} onTab={open}>
      {config === undefined && <p role="status">Je charge ses réglages…</p>}
      {config === null && <p role="alert" className="es-error">Impossible de charger ses réglages. Recharge la page.</p>}
      {config && (!config.on || off) && tab !== "reglages" && <p className="es-warn">{config.on ? "Bino est caché sur cet appareil." : "Bino est éteint pour tout le monde."} Rallume-le dans Réglages pour l’entendre ici.</p>}
      {config && tab === "reglages" && <div className="es-two">
        <section className="es-card">
          <Switch on={config.on} disabled={busy} label="Bino est allumé" help="Éteint, il disparaît partout et pour tout le monde : lui, ses bulles, la visite, les pages vides et la page introuvable." onChange={(value) => void save({ action: "switch", key: "on", value })} />
          <Switch on={config.talk} disabled={busy || !config.on} label="Il parle tout seul" help="Ses petites bulles quand on le déplace, le secoue, ou qu’il ne se passe rien. Éteint, il répond seulement quand on lui écrit." onChange={(value) => void save({ action: "switch", key: "talk", value })} />
          <Switch on={!off} disabled={!config.on} label="Visible sur cet appareil" help="Ne change que ton écran, ici." onChange={toggle} />
          {error && <p role="alert" className="es-error">{error}</p>}
          <p className="es-note">Il est partout dans l’app, accueil compris. Si personne ne le touche pendant 30 secondes, il se range sur le côté. Il ne se montre pas sur la page d’accueil du site, celle qu’on voit sans être connecté.</p>
        </section>
        <section className="es-card">
          <h2>Sa façon d’être</h2>
          <ul className="ps-rules">
            <li><b>Il tutoie et va droit au but.</b> Une réponse, un bouton, et c’est tout.</li>
            <li><b>Il n’invente pas.</b> S’il ne sait pas, il le dit et envoie vers l’équipe.</li>
            <li><b>Il ne promet jamais d’argent.</b> Aucun chiffre, aucun « deviens riche ».</li>
            <li><b>Il ne dérange pas.</b> De lui-même, il parle au plus une fois toutes les 40 secondes, jamais pendant que tu écris, et ne fait pas de publicité.</li>
            <li><b>Il ne demande jamais</b> un mot de passe, une carte ou un IBAN.</li>
          </ul>
        </section>
      </div>}
      {config && tab === "reponses" && <Reponses config={config} />}
      {config && tab === "phrases" && <Paroles config={config} />}
      {tab === "essais" && <>
        <section className="es-card"><h2>Ses réactions</h2>
          <p>Chaque bouton joue la vraie réaction, avec le Bino de ton écran. Tu peux aussi le secouer toi-même : garde le doigt ou la souris appuyé et fais des allers-retours rapides pendant quatre secondes. Pour le taper, clique plusieurs fois de suite sur lui ; un seul clic ouvre la discussion.</p>
          <div className="ps-groups">{momentGroups.map(([group, ids]) => <div key={group}><h3>{group}</h3><div className="es-chips" role="group" aria-label={group}>{ids.map((id) => <button type="button" key={id} disabled={!config?.on || off} onClick={() => playBino({ moment: id })}>{moments[id].label}</button>)}</div></div>)}</div>
        </section>
        <div className="es-two">
          <section className="es-card"><h2>Ses humeurs</h2>
            <div className="ps-stage"><Bino mood={mood} follow label="Bino, la mascotte de Mentora" /></div>
            <div className="es-chips" role="group" aria-label="Humeurs">{moods.map(([id, label]) => <button type="button" key={id} aria-pressed={mood === id} onClick={() => setMood(id)}>{label}</button>)}</div>
          </section>
          <section className="es-card"><h2>Les pages vides</h2>
            <div className="ps-stage"><BinoVide key={vide} kind={vide} /></div>
            <div className="es-chips" role="group" aria-label="Page vide à voir">{vides.map(([id, label]) => <button type="button" key={id} aria-pressed={vide === id} onClick={() => setVide(id)}>{label}</button>)}</div>
          </section>
        </div>
        <div className="ps-scenes">
          <section className="es-card"><h2>La visite guidée</h2><p>Il montre le site étape par étape, sur ton vrai compte.</p>
            <div className="es-chips"><button type="button" onClick={() => askBinoVisit("beginner")}>Visite d’un débutant</button><button type="button" onClick={() => askBinoVisit("mentor")}>Visite d’un parrain</button></div></section>
          <section className="es-card"><h2>Les bons moments</h2><p>Il fête ce qui compte, une seule fois.</p>
            <div className="es-chips"><button type="button" onClick={() => setLaunch("premiere")}>Première prestation</button><button type="button" onClick={() => setLaunch("avis")}>Avis reçu</button><button type="button" onClick={() => setLaunch("palier")}>Palier de fidélité</button></div></section>
          <section className="es-card"><h2>Parrain et débutant</h2><p>Ses deux moitiés se séparent pour montrer qui fait quoi.</p>
            <div className="es-chips"><button type="button" onClick={() => setLaunch("idee")}>Voir Bino se séparer</button></div></section>
          <section className="es-card"><h2>La page introuvable</h2><p>Bino a perdu ses lunettes. Touche-les pour les lui rendre.</p>
            <div className="es-chips"><a href="/page-introuvable">Ouvrir la page</a></div></section>
        </div>
        {launch === "idee" ? <BinoIdeeScene onClose={close} /> : launch && <BinoFete key={launch} kind={launch} onClose={close} />}
      </>}
    </Espace>
  );
}
