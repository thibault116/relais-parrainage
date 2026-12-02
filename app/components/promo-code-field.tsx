"use client";
import { useEffect, useRef, useState } from "react";
export type AppliedPromo = {
  revision:number;
  offer: string;
  code: string;
  paidCents: number;
  discountCents: number;
  grossCents: number;
  credits: number;
  bonusCredits: number;
};
const euro = (n: number) =>
  (n / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
export function PromoCodeField({
  offer,
  onChange,
  onReady,
}: {
  offer: string;
  onChange: (p: AppliedPromo | null) => void;
  onReady: (ready: boolean) => void;
}) {
  const [code, setCode] = useState(""),
    [applied, setApplied] = useState<AppliedPromo | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    sequence = useRef(0);
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("promo");
    if (from) setCode(from.slice(0, 32).toUpperCase());
    onChange(null);
    return () => {
      sequence.current++;
    };
  }, [offer, onChange]);
  useEffect(() => {
    onReady(!busy && (!code.trim() || !!applied));
  }, [busy, code, applied, onReady]);
  return (
    <div className="promo-checkout">
      <label>
        Code promo
        <input
          autoComplete="off"
          maxLength={32}
          value={code}
          onChange={(e) => {
            sequence.current++;
            setBusy(false);
            setCode(e.target.value.toUpperCase());
            setApplied(null);
            onChange(null);
            setError("");
          }}
          placeholder="Ton code"
        />
      </label>
      <button
        type="button"
        disabled={busy || !code.trim()}
        onClick={async () => {
          const ticket = ++sequence.current;
          setBusy(true);
          setError("");
          try {
            const r = await fetch("/api/promotions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, offer }),
              }),
              d = await r.json();
            if (ticket !== sequence.current) return;
            if (!r.ok) throw Error(d.error);
            const p = { ...d, offer };
            setApplied(p);
            onChange(p);
          } catch (e) {
            if (ticket === sequence.current) {
              setError((e as Error).message);
              setApplied(null);
              onChange(null);
            }
          } finally {
            if (ticket === sequence.current) setBusy(false);
          }
        }}
      >
        {busy ? "Vérification…" : "Appliquer"}
      </button>
      {applied && (
        <p role="status">
          {applied.discountCents > 0 && <><s>{euro(applied.grossCents)}</s>{" "}
          <strong>{euro(applied.paidCents)}</strong> ·{" "}
          {euro(applied.discountCents)} économisés{" "}</>}
          {applied.bonusCredits > 0 && <><strong>+{applied.bonusCredits.toLocaleString("fr-FR")} crédits offerts</strong> · {applied.credits.toLocaleString("fr-FR")} crédits au total{" "}</>}
          <button
            type="button"
            onClick={() => {
              setCode("");
              setApplied(null);
              onChange(null);
            }}
          >
            Retirer
          </button>
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
