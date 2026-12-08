"use client";
// Programme de fidélité des parrains : configuration (parrain), paliers et progression (débutant), détail du prix.
// Tous les calculs font foi côté serveur (/api/loyalty et la réservation) ; ce composant ne fait qu'afficher.
import { useEffect, useMemo, useState } from "react";
import { Award, Check, Gift, Plus, Trash2 } from "lucide-react";
import "./loyalty.css";

export type LoyaltyTier = { after: number; percent: number };
export type LoyaltyQuote = { baseCredits: number; percent: number; savedCredits: number; finalCredits: number; after: number };
export type LoyaltyView = {
  program: { tiers: LoyaltyTier[] } | null;
  viewer?: { completed: number; current: LoyaltyTier | null; next: LoyaltyTier | null; remaining: number } | null;
  quote?: LoyaltyQuote | null;
};

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const credits = (n: number) => `${n.toLocaleString("fr-FR")} crédit${n > 1 ? "s" : ""}`;

export function useLoyalty(params: { profile?: string; service?: string } | null) {
  const [data, setData] = useState<LoyaltyView | null>(null);
  const key = params ? (params.service ? `service=${params.service}` : params.profile ? `profile=${params.profile}` : "") : "";
  useEffect(() => {
    setData(null);
    if (!key) return;
    const controller = new AbortController();
    const load = () =>
      void fetch(`/api/loyalty?${key}`, { cache: "no-store", signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (!controller.signal.aborted) setData(d); })
        .catch(() => {});
    load();
    window.addEventListener("mentora-loyalty-updated", load);
    return () => { controller.abort(); window.removeEventListener("mentora-loyalty-updated", load); };
  }, [key]);
  return data;
}

const done = (n: number, verb: string) => (n > 1 ? `${n} prestations ${verb}s` : `${n} prestation ${verb}`);
export function progressLabel(viewer: NonNullable<LoyaltyView["viewer"]>) {
  const head = done(viewer.completed, "réalisée");
  if (!viewer.next) return viewer.current ? `${head} — tu profites de la meilleure réduction : -${viewer.current.percent} %` : head;
  return `${head} — encore ${viewer.remaining} pour débloquer -${viewer.next.percent} %`;
}

/** Paliers et progression ; `tiers` seul = aperçu (côté parrain). */
export function LoyaltyTiers({ tiers, viewer, compact = false }: { tiers: LoyaltyTier[]; viewer?: LoyaltyView["viewer"]; compact?: boolean }) {
  const sorted = useMemo(() => [...tiers].sort((a, b) => a.after - b.after), [tiers]);
  const last = sorted[sorted.length - 1];
  const ratio = viewer && last ? Math.min(1, viewer.completed / last.after) : 0;
  return (
    <div className={`loyalty-tiers${compact ? " compact" : ""}`}>
      {viewer && (
        <div className="loyalty-progress" role="status">
          <p>{progressLabel(viewer)}</p>
          <span className="loyalty-bar" aria-hidden="true"><span style={{ width: `${Math.round(ratio * 100)}%` }} /></span>
        </div>
      )}
      <ol>
        {sorted.map((t) => {
          const reached = !!viewer && viewer.completed >= t.after;
          const active = !!viewer?.current && viewer.current.after === t.after;
          return (
            <li key={t.after} className={`${reached ? "reached" : ""}${active ? " active" : ""}`}>
              <span className="loyalty-step" aria-hidden="true">{reached ? <Check size={15} /> : t.after}</span>
              <span className="loyalty-step-text">
                <small>Après {done(t.after, "terminée")}</small>
                <strong>-{t.percent} %</strong>
              </span>
              {active && <em>Ta réduction</em>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Section « Programme de fidélité » sur le profil d'un parrain ou une page de prestation. */
export function LoyaltySection({ data, heading = "h3", className = "" }: { data: LoyaltyView | null; heading?: "h2" | "h3"; className?: string }) {
  if (!data?.program?.tiers.length) return null;
  const H = heading;
  return (
    <section className={`loyalty-section ${className}`} aria-label="Programme de fidélité">
      <H><Award size={19} aria-hidden="true" />Programme de fidélité</H>
      <p className="loyalty-intro">Plus tu termines de prestations avec ce parrain, plus ta réduction augmente. Seul le meilleur palier atteint s’applique.</p>
      <LoyaltyTiers tiers={data.program.tiers} viewer={data.viewer} />
    </section>
  );
}

/** Détail du prix avant l'envoi de la demande. */
export function LoyaltyPrice({ quote }: { quote: LoyaltyQuote }) {
  return (
    <div className="loyalty-price" aria-label="Prix avec la réduction fidélité">
      <span className="loyalty-badge"><Gift size={15} aria-hidden="true" />Réduction fidélité -{quote.percent} %</span>
      <dl>
        <div><dt>Prix initial</dt><dd><s>{credits(quote.baseCredits)}</s></dd></div>
        <div><dt>Réduction ({quote.percent} %)</dt><dd>-{credits(quote.savedCredits)}</dd></div>
        <div className="total"><dt>À payer</dt><dd>{quote.finalCredits === 0 ? "Gratuit" : credits(quote.finalCredits)}</dd></div>
      </dl>
    </div>
  );
}

type Draft = { after: string; percent: string };
/** Configuration du programme, dans la gestion des prestations du parrain. */
export function LoyaltyEditor({ readOnly = false }: { readOnly?: boolean }) {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [rows, setRows] = useState<Draft[]>([]);
  const [confirmFull, setConfirmFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void fetch("/api/loyalty", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setAllowed(!!d?.allowed);
        if (d?.program) {
          setEnabled(!!d.program.enabled);
          setRows(d.program.tiers.map((t: LoyaltyTier) => ({ after: String(t.after), percent: String(t.percent) })));
          setConfirmFull(d.program.tiers.some((t: LoyaltyTier) => t.percent === 100));
        }
      })
      .catch(() => setAllowed(false));
  }, []);
  const parsed = rows.map((r) => ({ after: Number(r.after), percent: Number(r.percent) }));
  const problem = useMemo(() => {
    const seen = new Set<number>();
    for (const t of parsed) {
      if (!Number.isInteger(t.after) || t.after < 1) return "Chaque palier doit demander au moins 1 prestation terminée (nombre entier).";
      if (!Number.isInteger(t.percent) || t.percent < 1 || t.percent > 100) return "La réduction doit être un pourcentage entier entre 1 et 100 %.";
      if (seen.has(t.after)) return `Deux paliers demandent ${plural(t.after, "prestation")}.`;
      seen.add(t.after);
    }
    const sorted = [...parsed].sort((a, b) => a.after - b.after);
    for (let i = 1; i < sorted.length; i++)
      if (sorted[i]!.percent <= sorted[i - 1]!.percent) return "Chaque palier doit offrir une réduction plus élevée que le précédent.";
    if (enabled && !parsed.length) return "Ajoute au moins un palier pour activer ton programme.";
    return "";
  }, [parsed, enabled]);
  const hasFull = parsed.some((t) => t.percent === 100);
  if (!allowed) return null;
  function update(i: number, key: keyof Draft, value: string) {
    setMessage("");
    setRows((list) => list.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  }
  function add() {
    setMessage("");
    const sorted = [...parsed].filter((t) => Number.isFinite(t.after)).sort((a, b) => a.after - b.after);
    const last = sorted[sorted.length - 1];
    setRows((list) => [...list, last ? { after: String(last.after + 5), percent: String(Math.min(100, last.percent + 5)) } : { after: "1", percent: "5" }]);
  }
  async function save() {
    if (readOnly || busy || problem) return;
    if (hasFull && !confirmFull) { setError("Confirme la réduction de 100 % avant d’enregistrer."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const r = await fetch("/api/loyalty", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, tiers: parsed, confirmFull: hasFull && confirmFull }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error || "Enregistrement impossible.");
      setRows(d.program.tiers.map((t: LoyaltyTier) => ({ after: String(t.after), percent: String(t.percent) })));
      setMessage(d.program.enabled ? "Programme enregistré et actif pour tes prochaines réservations." : "Programme enregistré (désactivé).");
      window.dispatchEvent(new Event("mentora-loyalty-updated"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const preview = parsed.filter((t) => Number.isInteger(t.after) && t.after > 0 && Number.isInteger(t.percent) && t.percent > 0 && t.percent <= 100);
  return (
    <section className="commerce-card loyalty-editor" aria-labelledby="loyalty-editor-title">
      <header>
        <h2 id="loyalty-editor-title"><Award size={20} aria-hidden="true" />Programme de fidélité</h2>
        <label className="loyalty-switch">
          <input type="checkbox" role="switch" checked={enabled} disabled={readOnly} onChange={(e) => { setEnabled(e.target.checked); setMessage(""); }} />
          <span>{enabled ? "Activé" : "Désactivé"}</span>
        </label>
      </header>
      <p>Récompense les débutants qui reviennent. La réduction est financée par toi : elle baisse le prix payé en crédits et ta rémunération sur cette prestation. Les changements s’appliquent aux prochaines réservations uniquement.</p>
      <div className="loyalty-rows">
        {rows.map((r, i) => (
          <div className="loyalty-row" key={i}>
            <label>Prestations terminées<input type="number" inputMode="numeric" min={1} step={1} value={r.after} disabled={readOnly} onChange={(e) => update(i, "after", e.target.value)} /></label>
            <label>Réduction (%)<input type="number" inputMode="numeric" min={1} max={100} step={1} value={r.percent} disabled={readOnly} onChange={(e) => update(i, "percent", e.target.value)} /></label>
            <button type="button" className="loyalty-remove" aria-label={`Supprimer le palier ${i + 1}`} disabled={readOnly} onClick={() => { setRows((list) => list.filter((_, j) => j !== i)); setMessage(""); }}><Trash2 size={18} /></button>
          </div>
        ))}
        {!rows.length && <p className="loyalty-empty">Aucun palier pour l’instant. Exemple : après 1 prestation, -5 % ; après 5, -10 %.</p>}
      </div>
      <button type="button" className="commerce-row" disabled={readOnly} onClick={add}><Plus size={18} />Ajouter un palier</button>
      {hasFull && (
        <label className="commerce-check">
          <input type="checkbox" checked={confirmFull} disabled={readOnly} onChange={(e) => setConfirmFull(e.target.checked)} />
          Je confirme : avec -100 %, la prestation est gratuite pour le débutant et je ne suis pas rémunéré.
        </label>
      )}
      {problem && rows.length > 0 && <p role="alert" className="loyalty-problem">{problem}</p>}
      {!!preview.length && (
        <div className="loyalty-preview">
          <h3>Aperçu pour les débutants</h3>
          <LoyaltyTiers tiers={preview} compact />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <button type="button" className="commerce-primary" disabled={readOnly || busy || !!problem} onClick={() => void save()}>{busy ? "Enregistrement…" : "Enregistrer le programme"}</button>
      {readOnly && <small>Aperçu en lecture seule.</small>}
    </section>
  );
}
