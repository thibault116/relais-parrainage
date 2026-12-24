"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Star } from "lucide-react";
import { serviceCreditLabel } from "@/lib/monetization/catalog";
import { labApi, labShake, labSound, useLab } from "./lab-core";

/* 4, 12, 14. Packs */
export type LabPacks = { services: { id: string; mentor: string; title: string; credits: number; image: string }[]; best: string | null; sales: number };
type Pack = { id: string; name: string; cents: number; credits: number };
export function useLabPacks() {
  const lab = useLab();
  const [data, setData] = useState<LabPacks | null>(null);
  useEffect(() => {
    if (!lab) return setData(null);
    let live = true;
    void labApi<LabPacks>("packs").then((d) => live && setData(d)).catch(() => {});
    return () => { live = false; };
  }, [lab]);
  return data;
}
export function PackServices({ pack, data }: { pack: Pack; data: LabPacks }) {
  const open = data.services.filter((s) => s.credits <= pack.credits);
  const paid = open.filter((s) => s.credits > 0);
  return (
    <div className="lab-pack">
      <b>{paid.length ? "Avec ce pack, tu peux réserver" : "Prestations à ce prix"}</b>
      {paid.length ? (
        <ul>
          {paid.slice(0, 3).map((s) => {
            const times = Math.floor(pack.credits / s.credits);
            return (
              <li key={s.id}>
                <a href={`/?mobile=marketplace&service=${s.id}#workspace`}>
                  {s.image ? <img src={`/api/admin/prestations?image=${s.image}`} alt="" loading="lazy" /> : <i aria-hidden="true">{s.title.slice(0, 1)}</i>}
                  <span>
                    <strong>{s.title}</strong>
                    <small>{serviceCreditLabel(s.credits)} · par {s.mentor}{times > 1 ? ` · jusqu’à ${times} fois` : ""}</small>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>Aucune prestation publiée à ce prix pour le moment.</p>
      )}
      {paid.length > 3 && <small>et {paid.length - 3} autre{paid.length > 4 ? "s" : ""} au choix</small>}
    </div>
  );
}
export function PackCompare({ offers, data }: { offers: Pack[]; data: LabPacks }) {
  const unit = (p: Pack) => (p.cents / p.credits);
  const base = unit(offers[0]);
  const euro = (n: number) => (n / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  const rows: [string, (p: Pack) => string][] = [
    ["Prix", (p) => euro(p.cents)],
    ["Crédits", (p) => p.credits.toLocaleString("fr-FR")],
    ["100 crédits te coûtent", (p) => euro(unit(p) * 100)],
    ["Économie par crédit", (p) => (Math.round((1 - unit(p) / base) * 100) > 0 ? `${Math.round((1 - unit(p) / base) * 100)} %` : "Prix de base")],
    ["Prestations accessibles", (p) => `${data.services.filter((s) => s.credits <= p.credits).length} sur ${data.services.length}`],
  ];
  return (
    <section className="lab-compare" aria-labelledby="lab-compare-title">
      <h3 id="lab-compare-title">Comparer les packs</h3>
      <div tabIndex={0} role="region" aria-label="Tableau comparatif, à faire défiler">
        <table>
          <thead><tr><th scope="col"><span className="lab-sr">Critère</span></th>{offers.map((p) => <th scope="col" key={p.id}>{p.name}</th>)}</tr></thead>
          <tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th>{offers.map((p) => <td key={p.id}>{value(p)}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

/* 1. Avis : étoiles et petit texte */
type Review = { id: string; rating: number; body: string; author: string; self_test: number; created_at: string };
const Stars = ({ n }: { n: number }) => <span className="lab-stars" role="img" aria-label={`${n} étoile${n > 1 ? "s" : ""} sur 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={16} fill={i <= n ? "currentColor" : "none"} />)}</span>;
const words = ["", "Décevant", "Moyen", "Correct", "Très bien", "Excellent"];
export function LabReviewForm({ kind, refId, title, score = 0, before, onDone }: { kind: "service" | "pair"; refId: string; title: string; score?: number; before?: (rating: number) => Promise<unknown>; onDone?: () => void }) {
  const lab = useLab();
  const [existing, setExisting] = useState<Review | null | undefined>(undefined),
    [rating, setRating] = useState(score),
    [body, setBody] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const load = useCallback(() => labApi<{ reviews: Review[] }>(`reviews&ref=${refId}`).then((d) => setExisting(d.reviews[0] ?? null)), [refId]);
  useEffect(() => { if (lab) void load().catch(() => setExisting(null)); }, [lab, load]);
  if (!lab || existing === undefined) return null;
  if (existing) return <div className="lab-review-done"><Stars n={existing.rating} /><p>{existing.body}</p><small>Ton avis est enregistré. Merci.</small></div>;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!rating) {
      labShake(e.currentTarget.querySelector(".lab-star-input"));
      return setError("Choisis d’abord un nombre d’étoiles.");
    }
    setBusy(true);
    setError("");
    try {
      await before?.(rating);
      await labApi("", { action: "review", kind, ref: refId, rating, body });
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
    <form className="lab-review" onSubmit={submit}>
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
