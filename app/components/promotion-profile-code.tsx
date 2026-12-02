"use client";
import { useEffect, useState } from "react";
import { useFeature } from "./beta";
export function PromotionProfileCode() {
  const enabled = useFeature("promoAffiliations"),
    [codes, setCodes] = useState<
      {
        id: string;
        code: string;
        discount_bps: number;
        bonus_bps: number;
        commission_bps: number;
      }[]
    >([]),
    [notice, setNotice] = useState("");
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetch("/api/promotions", { cache: "no-store" })
      .then(async (r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active)
          setCodes(d?.codes?.filter((c: any) => c.status === "active") || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [enabled]);
  if (!enabled || !codes.length) return null;
  return (
    <section className="profile-ambassador">
      <header>
        <span>Mes codes promo</span>
        <a href="/?mobile=admin&adminTab=promotions&promoTab=personal#moderation">
          Mon espace affilié →
        </a>
      </header>
      {codes.map((c) => (
        <div key={c.id}>
          <strong>{c.code}</strong>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(c.code);
                setNotice("Code copié.");
              } catch {
                setNotice("Copie indisponible.");
              }
            }}
          >
            Copier
          </button>
          <small>
            {c.discount_bps / 100} % de réduction · {c.bonus_bps / 100} % de crédits offerts · {c.commission_bps / 100} %
            de commission
          </small>
        </div>
      ))}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
