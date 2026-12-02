"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { euroPayoutCountries, payoutCountryLabel } from "@/lib/monetization/bank-countries";
const endpoint = "/api/admin/monetization/connect-pilot";
const euro = (c: number) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
type Data = { availableCents: number; minimumCents: number; error: string; platform: { availableCents: number; country: string } | null;
  account: { ready: boolean; submitted: boolean; due: string[]; last4: string } | null;
  withdrawals: { id: string; amount_cents: number; status: string; error: string; created_at: string }[] };
const labels: Record<string, string> = { creating: "À confirmer", funded: "Transféré, virement à lancer", sending: "Virement à confirmer", pending: "En route vers ta banque", paid: "Versé", failed: "Refusé, rien n’est parti", payout_failed: "Virement refusé" };
async function call(body?: unknown) {
  const r = await fetch(endpoint, { cache: "no-store", ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  const d = await r.json(); if (!r.ok) throw Error(d.error || "Opération indisponible."); return d;
}
// Principal account only: the API refuses everyone else.
export function StripePilot() {
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [country, setCountry] = useState("FR"), [amount, setAmount] = useState("1"), [confirming, setConfirming] = useState(false);
  const key = useRef<string | null>(null);
  const load = useCallback(async () => setData(await call()), []);
  useEffect(() => { void load().catch(e => setError((e as Error).message)); }, [load]);
  const cents = Math.round(Number(amount.replace(",", ".")) * 100);
  const valid = !!data && Number.isInteger(cents) && cents >= data.minimumCents && cents <= data.availableCents;
  async function run(work: () => Promise<void>) {
    setBusy(true); setError("");
    try { await work(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const setup = () => run(async () => { location.assign((await call({ action: "setup", country })).url); });
  const withdraw = () => run(async () => {
    key.current ||= crypto.randomUUID();
    await call({ action: "withdraw", key: key.current, cents, confirmReal: true });
    key.current = null; setConfirming(false); await load();
  });
  return <section className="commerce-card" aria-label="Retrait Stripe, essai réel">
    <h2>Retrait Stripe · essai réel</h2>
    <p>Visible uniquement sur ton compte. Argent réel, pris sur le solde Stripe de Mentora.</p>
    {data && <>
      <p><strong>{euro(data.availableCents)}</strong> de solde d’essai{data.platform && <> · Solde Stripe de Mentora : {euro(data.platform.availableCents)}{data.platform.country && ` (compte ${data.platform.country})`}</>}</p>
      {data.error && <p role="alert">Stripe : {data.error}</p>}
      {data.account?.ready ? <>
        <p>Compte validé{data.account.last4 && ` · IBAN •••• ${data.account.last4}`}</p>
        <label>Montant en euros<input inputMode="decimal" value={amount} disabled={busy || confirming} onChange={e => { setAmount(e.target.value); key.current = null; }} /></label>
        {confirming
          ? <><p role="status">{euro(cents)} réels vont partir vers ton compte bancaire.</p><button type="button" className="commerce-primary" disabled={busy} onClick={withdraw}>Confirmer le virement réel</button><button type="button" className="commerce-row" disabled={busy} onClick={() => setConfirming(false)}>Annuler</button></>
          : <button type="button" className="commerce-primary" disabled={busy || !valid} onClick={() => setConfirming(true)}>Retirer</button>}
      </> : <>
        {data.account?.submitted && <p role="status">Dossier envoyé{data.account.due.length ? `, ${data.account.due.length} information(s) à compléter` : ", vérification par Stripe en cours"}.</p>}
        {!data.account && <label>Pays de résidence<select value={country} disabled={busy} onChange={e => setCountry(e.target.value)}>{[...euroPayoutCountries].map(c => <option key={c} value={c}>{payoutCountryLabel(c)}</option>)}</select></label>}
        <button type="button" className="commerce-primary" disabled={busy} onClick={setup}>{data.account ? "Reprendre mon dossier Stripe" : "Configurer mon compte de retrait"}</button>
      </>}
      {data.withdrawals.map(w => <article key={w.id}><p><strong>{euro(Number(w.amount_cents))}</strong> · {labels[w.status] || w.status}<br /><small>{new Date(w.created_at).toLocaleString("fr-FR")}</small></p>{w.error && <p>{w.error}</p>}
        {["creating", "funded", "sending", "payout_failed"].includes(w.status) && <button type="button" className="commerce-row" disabled={busy} onClick={() => run(async () => { await call({ action: "resume", id: w.id }); await load(); })}>Reprendre ce retrait</button>}</article>)}
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
