"use client";
// Les scènes de Bino : pages vides, visite guidée, page introuvable, bons moments, et l'idée parrain + débutant.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";
import { clip, type ClipName } from "@/lib/pepite/motion";
import { lunettesMarkup, type Pose } from "@/lib/pepite/rig";
import { calm } from "../lab/lab-core";
import { Bino } from "./pepite";
import "./pepite.css";
import "./scenes.css";

/* ---- 1. Pages vides ---- */
export type EmptyKind = "demandes" | "demandes-parrain" | "contacts" | "messages" | "notifications";
const vides: Record<EmptyKind, { mood: ClipName; title: string; text: string; label: string; href: string }> = {
  demandes: { mood: "point", title: "Rien en attente", text: "Réserve une prestation : la réponse de ton parrain s’affichera ici.", label: "Voir les prestations", href: "/?mobile=marketplace#workspace" },
  "demandes-parrain": { mood: "wave", title: "Tu es à jour", text: "Quand un débutant te réserve, sa demande arrive ici. Vérifie que tes prestations sont bien visibles.", label: "Mes prestations", href: "/?mobile=services#workspace" },
  contacts: { mood: "wave", title: "Aucune demande de contact", text: "Quand un membre veut t’écrire, tu choisis ici de l’accepter ou non.", label: "Découvrir des membres", href: "/?mobile=home#workspace" },
  messages: { mood: "talk", title: "On commence par qui ?", text: "Ouvre la fiche d’un membre et demande à le contacter. Votre conversation s’ouvrira ici.", label: "Trouver un membre", href: "/?mobile=home#workspace" },
  notifications: { mood: "sleep", title: "Tout est calme", text: "Réponses, demandes et avis arriveront ici. Active les alertes pour ne rien rater.", label: "Régler mes alertes", href: "/?mobile=settings&settingsSection=notifications#profile" },
};
export function BinoVide({ kind }: { kind: EmptyKind }) {
  const v = vides[kind];
  return (
    <div className="bino bv">
      <Bino mood={v.mood} />
      <strong>{v.title}</strong>
      <p>{v.text}</p>
      <a href={v.href}>{v.label}</a>
    </div>
  );
}

/* ---- 2. Visite guidée ---- */
const gestes: ClipName[] = ["talk", "point", "talk", "wink"];
export function BinoGuideCard({ index, last }: { index: number; last: number }) {
  return <Bino mood={index === 0 ? "wave" : index === last ? "gagne" : gestes[index % gestes.length]} />;
}

/* ---- 3. Page introuvable ---- */
export function BinoPerdu() {
  const [found, setFound] = useState<"non" | "vol" | "oui">("non"), [mood, setMood] = useState<ClipName>("cherche");
  const glasses = useMemo(() => ({ __html: lunettesMarkup() }), []);
  useEffect(() => {
    if (found !== "vol") return;
    const t = setTimeout(() => { setFound("oui"); setMood("happy"); }, calm() ? 0 : 620);
    return () => clearTimeout(t);
  }, [found]);
  useEffect(() => {
    if (mood !== "happy") return;
    const t = setTimeout(() => setMood("idle"), 1800);
    return () => clearTimeout(t);
  }, [mood]);
  return (
    <main className="bino bp" id="contenu">
      <div className="bp-stage">
        <Bino mood={mood} follow={found === "oui"} />
        {found !== "oui" && (
          <button type="button" className="bp-glasses" data-fly={found === "vol" || undefined} onClick={() => setFound("vol")} aria-label="Rendre ses lunettes à Bino">
            <svg viewBox="80 66 440 220" aria-hidden="true" dangerouslySetInnerHTML={glasses} />
          </button>
        )}
      </div>
      <div className="bp-text">
        <h1>{found === "oui" ? "Ah, je vois mieux !" : "Je ne trouve pas cette page"}</h1>
        <p role="status">{found === "oui" ? "La page n’existe plus, ou l’adresse est mal écrite. Mais je connais bien celles-ci :" : "Il faut dire que j’ai perdu mes lunettes. Tu me les passes ?"}</p>
        <nav aria-label="Pages utiles"><a href="/">Accueil</a><a href="/?mobile=marketplace#workspace">Prestations</a><a href="/guides">Guides</a></nav>
      </div>
    </main>
  );
}

/* ---- Fenêtre commune ---- */
function Scene({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={box} className="bino bf" aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current?.close(); }}>
      <div className="bf-card">
        <button type="button" className="bf-x" onClick={() => box.current?.close()} aria-label="Fermer"><X size={20} /></button>
        {children}
      </div>
    </dialog>
  );
}

/* ---- 4. Bons moments ---- */
export type PartyKind = "premiere" | "avis" | "palier";
const fetes: Record<PartyKind, { moods: [ClipName, ClipName]; title: string; text: string; label: string }> = {
  premiere: { moods: ["gagne", "danse"], title: "Première prestation terminée !", text: "Le plus dur, c’était de commencer. Raconte comment ça s’est passé : ton avis aidera le prochain débutant.", label: "Laisser un avis" },
  avis: { moods: ["happy", "love"], title: "On vient de te laisser un avis", text: "Il est déjà sur ton profil. Un petit merci fait toujours plaisir.", label: "Lire mon avis" },
  palier: { moods: ["shock", "cool"], title: "Palier débloqué : -10 %", text: "Ta réduction s’applique toute seule à ta prochaine réservation avec ce parrain.", label: "Voir ma réduction" },
};
export function BinoFete({ kind, onClose }: { kind: PartyKind; onClose: () => void }) {
  const f = fetes[kind], [step, setStep] = useState<0 | 1>(0);
  useEffect(() => { const t = setTimeout(() => setStep(1), 2600); return () => clearTimeout(t); }, []);
  return (
    <Scene label={f.title} onClose={onClose}>
      <div className="bf-stage"><Bino mood={f.moods[step]} /></div>
      {kind === "avis" && <div className="bf-stars" role="img" aria-label="5 étoiles sur 5">{[0, 1, 2, 3, 4].map((i) => <svg key={i} viewBox="0 0 24 24" style={{ "--i": i } as CSSProperties} aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.3l-5.8 3.1 1.1-6.4-4.7-4.6 6.5-.9z" /></svg>)}</div>}
      {kind === "palier" && <div className="bf-tier" role="img" aria-label="3 prestations sur 3"><i /><i /><i /></div>}
      <h2>{f.title}</h2>
      <p>{f.text}</p>
      <form method="dialog"><button className="bf-go">{f.label}</button></form>
      <small>Essai pour ton compte : tout est inventé, rien n’est enregistré.</small>
    </Scene>
  );
}

/* ---- 5. Parrain et débutant ---- */
type Side = "ensemble" | "debutant" | "parrain";
const idees: Record<Side, { tab: string; title: string; text: string }> = {
  ensemble: { tab: "Ensemble", title: "Un binôme", text: "L’un apprend plus vite. L’autre est payé pour ce qu’il sait faire." },
  debutant: { tab: "Le débutant", title: "Il se lance dans la revente", text: "Il choisit une prestation et la réserve avec ses crédits." },
  parrain: { tab: "Le parrain", title: "Il revend déjà", text: "Il aide avec son expérience et gagne de l’argent sur chaque prestation terminée." },
};
export function BinoIdee() {
  const [side, setSide] = useState<Side>("ensemble"), now = useRef<Side>("ensemble"), gap = useRef(0), turn = useRef(0);
  useEffect(() => { now.current = side; }, [side]);
  const pose = useMemo(() => (ms: number): Pose => {
    const s = now.current, still = calm(), k = still ? 1 : 0.16, to = s === "ensemble" ? 0 : 74;
    gap.current += (to - gap.current) * k;
    turn.current += ((s === "debutant" ? -1 : s === "parrain" ? 1 : 0) - turn.current) * k;
    if (gap.current < 0.6) return clip(s === "ensemble" && ms < 700 ? "wave" : "idle", still ? 260 : ms);
    const t = still ? 0 : ms / 1000, w = Math.sin(t * 7), g = gap.current, a = turn.current;
    // La moitié dont on parle se penche et bouge, l'autre l'écoute.
    return { split: g, duo: true, x: -a * 46, rl: -g * 0.06 + Math.max(0, -a) * w * 3, rr: g * 0.06 + Math.max(0, a) * w * 3, look: [Math.max(0, a) * 0.9, 0], lookD: [Math.min(0, a) * 0.9, 0], bouche: "sourire", al: [38, 512 - Math.max(0, -a) * (150 + w * 26), 34], ar: [562, 512 - Math.max(0, a) * (150 + w * 26), 34], blink: t % 3 < 0.1 ? 1 : 0 };
  }, []);
  return (
    <div className="bi">
      <div className="bf-stage"><Bino pose={pose} /></div>
      <div className="bi-tabs" role="group" aria-label="Qui est qui ?">{(["debutant", "ensemble", "parrain"] as Side[]).map((s) => <button type="button" key={s} data-side={s} aria-pressed={side === s} onClick={() => setSide(s)}>{idees[s].tab}</button>)}</div>
      <div aria-live="polite"><h2>{idees[side].title}</h2><p>{idees[side].text}</p></div>
    </div>
  );
}
export function BinoIdeeScene({ onClose }: { onClose: () => void }) { return <Scene label="Parrain et débutant, c’est quoi ?" onClose={onClose}><BinoIdee /></Scene>; }
