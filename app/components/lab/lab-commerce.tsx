"use client";
import { CreditCoin } from "../credit-coin";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Info, Star } from "lucide-react";
import { useOwnerPreview } from "../owner-preview";
import type { Service } from "../private-services";
import { HoldButton, labApi, labSound, memberTools } from "./lab-core";

/* Packs : « Le plus choisi », puis les prestations à la portée du pack ouvert */
export function useBestPack() {
  const [best, setBest] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void memberTools<{ best: string | null }>("best-pack").then((d) => live && setBest(d.best)).catch(() => {});
    return () => { live = false; };
  }, []);
  return best;
}
// Chargées avec la page des packs : la liste est déjà là quand la fenêtre d'achat s'ouvre.
let services: Promise<Service[]> | undefined;
export const loadPackServices = () => (services = fetch("/api/admin/prestations", { cache: "no-store" }).then((r) => (r.ok ? r.json() : { services: [] })).then((d) => d.services as Service[]).catch(() => []));
/** Dans la fenêtre d'achat : ce que les crédits de ce pack, à eux seuls, permettent de se payer. */
export function PackServices({ credits }: { credits: number }) {
  const [found, setFound] = useState<Service[]>([]),
    [all, setAll] = useState(false);
  useEffect(() => {
    let live = true;
    void (services ?? loadPackServices()).then((all) => live && setFound(all));
    return () => { live = false; };
  }, []);
  // Ni gratuit, ni sur mesure pour une seule personne, ni fiche vide. Les plus chères d'abord : chaque pack montre ce qu'il apporte de plus.
  const list = found
    .filter(({ data: d }) => d.published && d.credits > 0 && d.credits <= credits && !/^(prestation )?sur[ -]?mesure/i.test(d.title.trim()) && d.description.trim().length >= 40)
    .sort((a, b) => b.data.credits - a.data.credits);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 3);
  return (
    <section className="lab-pack-services" aria-labelledby="lab-pack-services">
      <h4 id="lab-pack-services">Ce que tu peux te payer avec ces {credits.toLocaleString("fr-FR")} crédits</h4>
      <ul>
        {shown.map((s) => (
          <li key={s.id}>
            <a href={`/?mobile=marketplace&service=${s.id}#workspace`}>
              {s.data.image ? <img src={`/api/admin/prestations?image=${s.data.image}`} alt="" loading="lazy" /> : <i aria-hidden="true">{s.data.title.trim().slice(0, 1).toUpperCase()}</i>}
              <span><b>{s.data.title}</b>{s.profile && <small>Par {s.profile.name}</small>}</span>
              <strong><CreditCoin inline />{s.data.credits.toLocaleString("fr-FR")} <small>crédits</small></strong>
            </a>
          </li>
        ))}
      </ul>
      {list.length > shown.length && <button type="button" onClick={() => setAll(true)}>{list.length - shown.length === 1 ? "Voir l’autre prestation" : `Voir les ${list.length - shown.length} autres`}</button>}
    </section>
  );
}
/** Petit « i » à côté du solde : la bulle s'ouvre juste en dessous. */
export function CreditInfo() {
  const [open, setOpen] = useState(false);
  const host = useRef<HTMLSpanElement>(null),
    id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!host.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <span className="lab-info" ref={host}>
      <button type="button" aria-label="À quoi servent les crédits ?" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Info size={20} aria-hidden="true" /></button>
      <span id={id} role="status">
        {open && <span className="lab-info-bubble"><b>À quoi servent les crédits ?</b>Ils servent à payer l’aide d’un parrain. Quand tu fais une demande, son prix est mis de côté. Le parrain le reçoit une fois l’aide terminée. S’il refuse, tes crédits te sont rendus.</span>}
      </span>
    </span>
  );
}

/* Avis : étoiles et petit texte, après une aide terminée */
type Review = { id: string; rating: number; body: string; author: string; created_at: string };
const Stars = ({ n }: { n: number }) => <span className="lab-stars" role="img" aria-label={`${n} étoile${n > 1 ? "s" : ""} sur 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={16} fill={i <= n ? "currentColor" : "none"} />)}</span>;
const words = ["", "Décevant", "Moyen", "Correct", "Très bien", "Excellent"];
export function LabReviewForm({ kind, refId, title, before, onDone }: { kind: "service" | "pair"; refId: string; title: string; before?: (rating: number) => Promise<unknown>; onDone?: () => void }) {
  const [existing, setExisting] = useState<Review | null | undefined>(undefined),
    [rating, setRating] = useState(0),
    [body, setBody] = useState(""),
    [busy, setBusy] = useState(false),
    [rated, setRated] = useState(false),
    [error, setError] = useState("");
  const load = useCallback(() => memberTools<{ reviews: Review[] }>(`reviews&ref=${refId}`).then((d) => setExisting(d.reviews[0] ?? null)), [refId]);
  useEffect(() => { void load().catch(() => setExisting(null)); }, [load]);
  if (existing === undefined) return null;
  if (existing) return <div className="lab-review-done"><Stars n={existing.rating} /><p>{existing.body}</p><small>Ton avis est enregistré. Merci.</small></div>;
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      // La note ne part qu'une fois, même si l'envoi du texte échoue et qu'on recommence.
      if (before && !rated) {
        await before(rating);
        setRated(true);
      }
      await memberTools("", { action: "review", kind, ref: refId, rating, body: body.trim() });
      labSound("done");
      await load();
      onDone?.();
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="lab-review" onSubmit={send}>
      <h4>Comment s’est passé {kind === "pair" ? title : `« ${title} »`} ?</h4>
      <div className="lab-star-input" role="radiogroup" aria-label="Note sur 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" role="radio" key={n} aria-checked={rating === n} aria-label={`${n} étoile${n > 1 ? "s" : ""}, ${words[n]}`} disabled={busy || rated} onClick={() => setRating(n)}>
            <Star size={30} fill={n <= rating ? "currentColor" : "none"} />
          </button>
        ))}
        <span>{words[rating]}</span>
      </div>
      {/* Le texte n'apparaît qu'après les étoiles : la conversation garde sa place. */}
      {rating > 0 && (
        <>
          <label>
            En une ou deux phrases
            <textarea required minLength={10} maxLength={300} rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Ce que l’aide a changé pour toi" />
          </label>
          <small>{body.length}/300 · Visible par les membres, avec ton nom de profil. Un seul avis par aide, non modifiable.</small>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {rating > 0 && <button className="commerce-primary" disabled={busy}>{busy ? "Publication…" : "Publier mon avis"}</button>}
    </form>
  );
}
export function LabReviews({ service, mentor }: { service?: string; mentor?: string }) {
  const owner = useOwnerPreview();
  const [list, setList] = useState<Review[] | null>(null);
  useEffect(() => {
    if (!(service || mentor)) return;
    let live = true;
    void memberTools<{ reviews: Review[] }>(service ? `reviews&service=${service}` : `reviews&mentor=${mentor}`).then((d) => live && setList(d.reviews)).catch(() => {});
    return () => { live = false; };
  }, [service, mentor]);
  if (!list) return null;
  // Modération, compte administrateur principal seulement.
  const remove = (id: string) => void labApi("", { action: "review-remove", id }).then(() => setList((all) => all && all.filter((r) => r.id !== id))).catch(() => {});
  return (
    <section className="lab-reviews service-page-section">
      <h2>Avis des membres</h2>
      {list.length ? list.map((r) => <article key={r.id}><header><Stars n={r.rating} /><b>{r.author}</b><time dateTime={r.created_at}>{new Date(r.created_at).toLocaleDateString("fr-FR", { dateStyle: "long" })}</time></header><p>{r.body}</p>{owner && <HoldButton onHold={() => remove(r.id)}>Retirer cet avis</HoldButton>}</article>) : <p>Pas encore d’avis. Le premier arrivera après une aide terminée.</p>}
    </section>
  );
}
