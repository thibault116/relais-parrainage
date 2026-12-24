"use client";
import { useRef, useState } from "react";
import { specialties, times } from "@/lib/profile";
import { RealSite } from "./atelier-nav";
import { labApi, labSound } from "./lab-core";

const euro = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
/* 10. L'étiquette : l'élément propre à Mentora */
function Tag() {
  const [v, setV] = useState({ buy: "8", sell: "24", cost: "2" });
  const n = (s: string) => Math.max(0, Number(s.replace(",", ".")) || 0);
  const margin = n(v.sell) - n(v.buy) - n(v.cost),
    rate = n(v.sell) ? Math.round((margin / n(v.sell)) * 100) : 0;
  const verdict = margin <= 0 ? "Tu perds de l’argent sur cet article." : rate < 25 ? "Ça passe, mais la moindre baisse de prix mange ta marge." : "Il te reste de quoi négocier.";
  const field = (key: keyof typeof v, label: string) => (
    <label>
      <span>{label}</span>
      <input inputMode="decimal" value={v[key]} maxLength={7} onChange={(e) => setV({ ...v, [key]: e.target.value.replace(/[^\d.,]/g, "") })} />
      <i>€</i>
    </label>
  );
  return (
    <div className="at-tag" data-loss={margin <= 0 || undefined}>
      <span className="at-tag-hole" aria-hidden="true" />
      <p>Que gagnes-tu vraiment ?</p>
      {field("buy", "Acheté")}
      {field("sell", "Vendu")}
      {field("cost", "Frais")}
      <output aria-live="polite"><small>Il te reste</small><strong key={margin}>{euro(margin)}</strong><span>{verdict}</span></output>
    </div>
  );
}
/* 8. Questions courtes, puis parrains */
type Mentor = { id: string; name: string; why: string[]; services: string[] };
const quiz = [
  { key: "need", title: "Qu’est-ce qui te bloque ?", options: [["sell", "Mes articles ne se vendent pas"], ["source", "Je ne sais pas où acheter"], ["start", "Je n’ai pas encore commencé"], ["grow", "Je plafonne"]] },
  { key: "taste", title: "Tu vends plutôt quoi ?", options: [["all", "Un peu de tout"], ...specialties.filter((s) => ["Vintage", "Sneakers", "Luxe", "Brocante"].includes(s)).map((s) => [s, s])] },
  { key: "time", title: "Tu es disponible quand ?", options: [["any", "Peu importe"], ...times.filter((t) => t !== "Flexible").map((t) => [t, t])] },
] as const;
function Quiz() {
  const [step, setStep] = useState(0),
    [answers, setAnswers] = useState<Record<string, string>>({}),
    [found, setFound] = useState<Mentor[] | null>(null),
    [error, setError] = useState("");
  async function pick(value: string) {
    const next = { ...answers, [quiz[step].key]: value };
    setAnswers(next);
    setStep(step + 1);
    if (step < quiz.length - 1) return;
    try {
      const d = await labApi<{ mentors: Mentor[] }>(`match&${new URLSearchParams(next)}`);
      setFound(d.mentors);
      labSound("done");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const restart = () => { setStep(0); setAnswers({}); setFound(null); setError(""); };
  const q = quiz[step];
  return (
    <div className="at-quiz">
      <div className="at-quiz-bar" role="progressbar" aria-label="Questions" aria-valuemin={0} aria-valuemax={3} aria-valuenow={step}><i style={{ transform: `scaleX(${(step + 0.3) / 3.3})` }} /></div>
      {q ? (
        <div key={q.key} className="at-quiz-step">
          <h3>{q.title}</h3>
          <div>{q.options.map(([value, label]) => <button type="button" key={value} onClick={() => void pick(value)}>{label}</button>)}</div>
          {step > 0 && <button type="button" className="at-link" onClick={() => setStep(step - 1)}>Question précédente</button>}
        </div>
      ) : (
        <div className="at-quiz-step" role="status">
          {error ? <p>{error}</p> : !found ? <p>On cherche dans les profils…</p> : found.length ? (
            <>
              <h3>{found.length === 1 ? "Ce parrain colle à ta situation" : `Ces ${found.length} parrains collent à ta situation`}</h3>
              <ul>{found.map((m) => <li key={m.id}><a href={`/membres/${m.id}`}><b>{m.name}</b><span>{m.why.join(", ")}</span>{m.services[0] && <small>Propose : {m.services.join(" · ")}</small>}</a></li>)}</ul>
              <a className="at-cta" href="/atelier/inscription">Créer mon compte pour lui écrire</a>
            </>
          ) : <><h3>Aucun parrain ne correspond exactement</h3><p>Essaie une réponse plus large : les parrains changent chaque semaine.</p></>}
          <button type="button" className="at-link" onClick={restart}>Recommencer</button>
        </div>
      )}
    </div>
  );
}
/* 42. La vraie application, avec des données fictives */
function Demo() {
  const frame = useRef<HTMLIFrameElement>(null),
    [role, setRole] = useState("");
  function start(next: string) {
    const w = window as unknown as Record<string, unknown>;
    w.__mentoraDemoRole = next;
    w.__mentoraDemoTour = { tourStep: 0, tourState: "new" };
    if (frame.current) frame.current.src = `/?uiTab=home&mobile=home&demo=${next}&v=${Date.now()}`;
    setRole(next);
  }
  return (
    <div className="at-demo">
      <div className="at-phone">
        <iframe name="mentora-demo" ref={frame} title="Démo de l’application Mentora" src="about:blank" />
        {!role && <div className="at-phone-pick"><b>Essaie la vraie app</b><button type="button" onClick={() => start("beginner")}>En débutant</button><button type="button" onClick={() => start("mentor")}>En parrain</button></div>}
      </div>
      <p>{role ? <>Tu es dans la vraie application, avec des membres fictifs. <button type="button" className="at-link" onClick={() => start(role === "mentor" ? "beginner" : "mentor")}>Passer en {role === "mentor" ? "débutant" : "parrain"}</button></> : "Aucun compte à créer pour essayer."}</p>
    </div>
  );
}
export function AtelierHome({ reviews, stories }: { reviews: { id: string; rating: number; body: string; author: string; mentor: string }[]; stories: { id: string; member: string; before: string; after: string }[] }) {
  return (
    <div className="at-home">
      <section className="at-hero">
        <div>
          <h1>Tes articles ne se vendent pas ?</h1>
          <p>Quelqu’un qui revend déjà regarde tes annonces, tes prix et tes photos avec toi. Tu choisis ton parrain et tu vois le prix avant de demander.</p>
          <a className="at-cta" href="#questions">Trouver mon parrain</a>
        </div>
        <Tag />
      </section>
      <section id="questions" className="at-split"><div><h2>Trois questions, puis des noms.</h2><p>On compare tes réponses aux profils publiés par les parrains. Pas besoin de compte pour voir le résultat.</p></div><Quiz /></section>
      <section className="at-split at-flip"><div><h2>Voici l’app. Pas une image de l’app.</h2><p>Ouvre un profil, lis une prestation, écris un message. Rien n’est envoyé.</p></div><Demo /></section>
      <section className="at-proof">
        <h2>Avant, après.</h2>
        {stories.length ? stories.map((s) => <article key={s.id}><p><small>Avant</small>{s.before}</p><p><small>Après</small>{s.after}</p><footer>{s.member}, avec son accord</footer></article>) : <p className="at-empty">Aucun avant/après publié : cette partie reste cachée au public tant qu’un membre n’a pas donné son accord. <a href="/atelier/temoignages">En ajouter un</a></p>}
        {reviews.length ? <ul>{reviews.map((r) => <li key={r.id}><span aria-label={`${r.rating} sur 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span><p>{r.body}</p><small>{r.author}, aidé par {r.mentor}</small></li>)}</ul> : <p className="at-empty">Aucun avis de membre pour l’instant. Tes avis d’essai n’apparaissent pas ici.</p>}
      </section>
      <RealSite />
    </div>
  );
}
