"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { ServiceCard, type Service } from "../private-services";
import { calm, labApi, labShake, labSound, memberTools, useLab } from "./lab-core";

/* Packs. « Le plus choisi » vaut pour tous ; les exemples et la comparaison sont en essai (compte principal). */
type Pack = { id: string; name: string; cents: number; credits: number };
export function useBestPack() {
  const [best, setBest] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void memberTools<{ best: string | null }>("best-pack").then((d) => live && setBest(d.best)).catch(() => {});
    return () => { live = false; };
  }, []);
  return best;
}
export function usePackServices() {
  const lab = useLab();
  const [services, setServices] = useState<Service[] | null>(null);
  useEffect(() => {
    if (!lab) return setServices(null);
    let live = true;
    void fetch("/api/admin/prestations", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => live && d && setServices((d.services as Service[]).filter((s) => s.data.published))).catch(() => {});
    return () => { live = false; };
  }, [lab]);
  return services;
}
export function PackExamples({ offers, services }: { offers: Pack[]; services: Service[] }) {
  const rail = useRef<HTMLDivElement>(null),
    [edge, setEdge] = useState({ start: true, end: false });
  const measure = useCallback(() => {
    const el = rail.current;
    if (el) setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, services]);
  const move = (way: number) => rail.current?.scrollBy({ left: way * 344, behavior: calm() ? "instant" : "smooth" });
  const cheapest = [...offers].sort((a, b) => a.credits - b.credits);
  // Vitrine : pas de prestation faite sur mesure pour une seule personne ni de fiche vide ; celles avec photo d'abord.
  const shown = services
    .filter((s) => !/^sur[ -]?mesure/i.test(s.data.title.trim()) && s.data.description.trim().length >= 40)
    .sort((a, b) => Number(!!b.data.image) - Number(!!a.data.image) || a.data.credits - b.data.credits)
    .slice(0, 12);
  if (!shown.length) return null;
  return (
    <section className="lab-examples" aria-labelledby="lab-examples-title">
      <header>
        <div>
          <h3 id="lab-examples-title">Ce que tes crédits t’ouvrent</h3>
          <p>De vraies prestations, proposées en ce moment par les parrains. Touche une carte pour la lire en entier.</p>
        </div>
        {!(edge.start && edge.end) && (
          <div className="lab-arrows">
            <button type="button" aria-label="Prestations précédentes" disabled={edge.start} onClick={() => move(-1)}><ChevronLeft /></button>
            <button type="button" aria-label="Prestations suivantes" disabled={edge.end} onClick={() => move(1)}><ChevronRight /></button>
          </div>
        )}
      </header>
      <div className="lab-rail" ref={rail} onScroll={measure} role="group" aria-label="Exemples de prestations, à faire défiler">
        {shown.map((s) => {
          const pack = cheapest.find((p) => p.credits >= s.data.credits);
          return (
            <div key={s.id}>
              <ServiceCard service={s} onOpen={() => window.location.assign(`/?mobile=marketplace&service=${s.id}#workspace`)} />
              <p>{s.data.credits === 0 ? "Aucun crédit à acheter" : pack ? <>Accessible dès le pack <b>{pack.name}</b></> : "Accessible en cumulant plusieurs packs"}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
export function PackCompare({ offers, services, marked }: { offers: Pack[]; services: Service[]; marked?: string }) {
  // Crédits obtenus pour 10 € : plus la barre est longue, plus le pack est avantageux.
  const value = (p: Pack) => (p.credits / p.cents) * 1000;
  const top = Math.max(...offers.map(value)),
    base = value(offers[0]);
  const paid = services.filter((s) => s.data.credits > 0);
  return (
    <section className="lab-compare" aria-labelledby="lab-compare-title">
      <header>
        <h3 id="lab-compare-title">Que donnent 10 € dans chaque pack ?</h3>
        <p>Plus la barre est longue, plus tu reçois de crédits pour le même argent.</p>
      </header>
      <table>
        <thead><tr><th scope="col">Pack</th><th scope="col">Tu reçois</th><th scope="col">Pour 10 €</th>{paid.length > 0 && <th scope="col">À ta portée avec un seul pack</th>}</tr></thead>
        <tbody>
          {offers.map((p, i) => {
            const more = Math.round((value(p) / base - 1) * 100);
            return (
              <tr key={p.id} data-best={p.id === marked || undefined}>
                <th scope="row"><b>{p.name}</b><small>{(p.cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</small></th>
                <td><strong>{p.credits.toLocaleString("fr-FR")}</strong> <small>crédits</small></td>
                <td className="lab-value"><span style={{ width: `${(value(p) / top) * 100}%`, animationDelay: `${i * 70}ms` }}>{Math.round(value(p)).toLocaleString("fr-FR")} crédits{more > 0 ? ` (+${more} %)` : ""}</span></td>
                {paid.length > 0 && <td><strong>{paid.filter((s) => s.data.credits <= p.credits).length}</strong> <small>{paid.filter((s) => s.data.credits <= p.credits).length > 1 ? "prestations" : "prestation"} sur {paid.length}</small></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/* Avis : étoiles et petit texte (en essai, compte principal) */
type Review = { id: string; rating: number; body: string; author: string; self_test: number; created_at: string };
export const Stars = ({ n }: { n: number }) => <span className="lab-stars" role="img" aria-label={`${n} étoile${n > 1 ? "s" : ""} sur 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={16} fill={i <= n ? "currentColor" : "none"} />)}</span>;
const words = ["", "Décevant", "Moyen", "Correct", "Très bien", "Excellent"];
/** Le formulaire seul : la simulation de l'atelier l'utilise sans rien enregistrer. */
export function ReviewForm({ title, score = 0, submit }: { title: string; score?: number; submit: (rating: number, body: string) => Promise<void> | void }) {
  const [rating, setRating] = useState(score),
    [body, setBody] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rating) {
      labShake(e.currentTarget.querySelector(".lab-star-input"));
      return setError("Choisis d’abord un nombre d’étoiles.");
    }
    setBusy(true);
    setError("");
    try {
      await submit(rating, body.trim());
      labSound("done");
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="lab-review" onSubmit={send}>
      <h4>Comment s’est passé « {title} » ?</h4>
      <div className="lab-star-input" role="radiogroup" aria-label="Note sur 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" role="radio" key={n} aria-checked={rating === n} aria-label={`${n} étoile${n > 1 ? "s" : ""}, ${words[n]}`} disabled={score > 0} onClick={() => setRating(n)}>
            <Star size={30} fill={n <= rating ? "currentColor" : "none"} />
          </button>
        ))}
        <span>{words[rating]}</span>
      </div>
      <label>
        En une ou deux phrases
        <textarea required minLength={10} maxLength={300} rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Ce que l’aide a changé pour toi" />
      </label>
      <small>{body.length}/300 · Un seul avis par aide, non modifiable.</small>
      {error && <p role="alert">{error}</p>}
      <button className="commerce-primary" disabled={busy}>{busy ? "Publication…" : "Publier mon avis"}</button>
    </form>
  );
}
export function LabReviewForm({ kind, refId, title, score = 0, before, onDone }: { kind: "service" | "pair"; refId: string; title: string; score?: number; before?: (rating: number) => Promise<unknown>; onDone?: () => void }) {
  const lab = useLab();
  const [existing, setExisting] = useState<Review | null | undefined>(undefined);
  const load = useCallback(() => labApi<{ reviews: Review[] }>(`reviews&ref=${refId}`).then((d) => setExisting(d.reviews[0] ?? null)), [refId]);
  useEffect(() => { if (lab) void load().catch(() => setExisting(null)); }, [lab, load]);
  if (!lab || existing === undefined) return null;
  if (existing) return <div className="lab-review-done"><Stars n={existing.rating} /><p>{existing.body}</p><small>Ton avis est enregistré. Merci.</small></div>;
  return (
    <ReviewForm
      title={title}
      score={score}
      submit={async (rating, body) => {
        await before?.(rating);
        await labApi("", { action: "review", kind, ref: refId, rating, body });
        await load();
        onDone?.();
      }}
    />
  );
}
export function LabReviews({ service, mentor }: { service?: string; mentor?: string }) {
  const lab = useLab();
  const [list, setList] = useState<Review[] | null>(null);
  useEffect(() => {
    if (!lab || !(service || mentor)) return;
    let live = true;
    void labApi<{ reviews: Review[] }>(service ? `reviews&service=${service}` : `reviews&mentor=${mentor}`).then((d) => live && setList(d.reviews)).catch(() => {});
    return () => { live = false; };
  }, [lab, service, mentor]);
  if (!lab || !list) return null;
  return (
    <section className="lab-reviews service-page-section">
      <h2>Avis des membres</h2>
      {list.length ? list.map((r) => <article key={r.id}><header><Stars n={r.rating} /><b>{r.author}</b>{!!Number(r.self_test) && <em>Essai, jamais public</em>}</header><p>{r.body}</p><time dateTime={r.created_at}>{new Date(r.created_at).toLocaleDateString("fr-FR", { dateStyle: "long" })}</time></article>) : <p>Pas encore d’avis. Le premier arrivera après une aide terminée.</p>}
    </section>
  );
}
