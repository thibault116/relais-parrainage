"use client";
import { useCallback, useEffect, useState } from "react";
import { useFeature } from "./beta";
import "./promo-affiliations.css";
const euro = (n: number) =>
  (n / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const states: Record<string, string> = {
  pending: "En attente",
  reserved: "Paiement en cours",
  confirmed: "Paiement confirmé",
  validated: "Validée",
  paid: "Payée",
  cancelled: "Annulée",
  expired: "Session expirée",
  failed: "Paiement échoué",
};
const blank = {
  code: "",
  ownerId: "",
  discountBps: 1000,
  commissionBps: 500,
  bonusBps: 0,
  members: false,
  expiresAt: null as string | null,
  maxUses: null as number | null,
  firstPurchase: false,
  allowCampaign: false,
  status: "active",
  id: undefined as string | undefined,
  revision: undefined as number | undefined,
};
async function request(body?: unknown, search = "") {
  const r = await fetch(
      "/api/admin/promotions" +
        (search ? "?search=" + encodeURIComponent(search) : ""),
      {
        cache: "no-store",
        ...(body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      },
    ),
    d = await r.json();
  if (!r.ok) throw Error(d.error || "Opération impossible.");
  return d;
}
export function PromoAffiliations() {
  const enabled = useFeature("promoAffiliations"),
    [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [tab, setTab] = useState("codes"),
    [form, setForm] = useState(blank),
    [search, setSearch] = useState(""),
    [members, setMembers] = useState<any[]>([]),
    [selectedMember, setSelectedMember] = useState<any>(null),
    [days, setDays] = useState(14),
    [dated, setDated] = useState(false),
    [settle, setSettle] = useState<any>(null),
    [reference, setReference] = useState(""),
    [remove, setRemove] = useState<string | null>(null);
  const load = useCallback(async () => {
    const d = await request();
    setData(d);
    setDays(d.config.hold_days);
    setForm((f) => (f.ownerId ? f : { ...f, ownerId: d.ownerId }));
  }, []);
  useEffect(() => {
    if (
      new URLSearchParams(window.location.search).get("promoTab") === "personal"
    )
      setTab("personal");
  }, []);
  useEffect(() => {
    if (enabled) void load().catch((e) => setError(e.message));
  }, [enabled, load]);
  useEffect(() => {
    if (!enabled || !search.trim()) {
      setMembers([]);
      return;
    }
    let active = true;
    const t = setTimeout(() => {
      request(undefined, search)
        .then((d) => {
          if (active) setMembers(d.members);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [search, enabled]);
  async function run(body: unknown) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(body);
      await load();
      setNotice("Enregistré.");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!enabled) return null;
  if (!data)
    return (
      <p role={error ? "alert" : "status"}>
        {error || "Chargement des codes promo…"}
      </p>
    );
  function edit(c: any) {
    setDated(!!c.expires_at);
    setForm({
      id: c.id,
      revision: Number(c.revision),
      code: c.code,
      ownerId: c.owner_id,
      discountBps: Number(c.discount_bps),
      commissionBps: Number(c.commission_bps),
      bonusBps: Number(c.bonus_bps),
      members: !!c.members,
      expiresAt: c.expires_at,
      maxUses: c.max_uses === null ? null : Number(c.max_uses),
      firstPurchase: !!c.first_purchase,
      allowCampaign: !!c.allow_campaign,
      status: c.status,
    });
    setTab("codes");
  }
  const transactions =
    tab === "personal" ? data.personal.transactions : data.transactions;
  return (
    <section className="promo-admin">
      <header className="promo-heading">
        <div>
          <span>MENTORA</span>
          <h2>Codes promo & Affiliations</h2>
        </div>
        <a href="/?mobile=payouts#profile">Wallet →</a>
      </header>
      <nav className="promo-tabs" aria-label="Affiliations">
        <button aria-pressed={tab === "codes"} onClick={() => setTab("codes")}>
          Mes codes
        </button>
        <button
          aria-pressed={tab === "transactions"}
          onClick={() => setTab("transactions")}
        >
          Commandes et commissions
        </button>
        <button
          aria-pressed={tab === "personal"}
          onClick={() => setTab("personal")}
        >
          Mon espace affilié
        </button>
      </nav>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {tab === "codes" && (
        <>
          <div className="promo-actions">
            <button
              disabled={busy}
              onClick={() => void run({ action: "webhook" })}
            >
              Configurer les événements Stripe
            </button>
            <button
              disabled={busy}
              onClick={() => void run({ action: "repair" })}
            >
              Actualiser les paiements en cours
            </button>
          </div>
          <form
            className="promo-card promo-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run({ action: "save", code: form })) {
                setForm({ ...blank, ownerId: data.ownerId });
                setDated(false);
                setSearch("");
              }
            }}
          >
            <header>
              <h3>{form.id ? "Modifier le code" : "Créer un code"}</h3>
              {form.id && (
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...blank, ownerId: data.ownerId });
                    setDated(false);
                  }}
                >
                  Nouveau code
                </button>
              )}
            </header>
            <div className="promo-form-grid">
              <label>
                Code
                <input
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Z0-9][A-Z0-9_-]{2,31}"
                  value={form.code}
                  onChange={(e) =>
                    setForm({ ...form, code: e.target.value.toUpperCase() })
                  }
                />
              </label>
              <label>
                Réduction (%)
                <input
                  required
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form.discountBps / 100}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      discountBps: Math.round(Number(e.target.value) * 100),
                    })
                  }
                />
              </label>
              <label>
                Crédits offerts (%)
                <input required type="number" min={0} max={100} step="0.01" value={form.bonusBps / 100} onChange={(e) => setForm({ ...form, bonusBps: Math.round(Number(e.target.value) * 100) })} />
              </label>
              <label>
                Commission (%)
                <input
                  required
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={form.commissionBps / 100}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      commissionBps: Math.round(Number(e.target.value) * 100),
                    })
                  }
                />
              </label>
              <label>
                Durée de validité
                <select
                  value={dated ? "date" : "unlimited"}
                  onChange={(e) => {
                    setDated(e.target.value === "date");
                    if (e.target.value === "unlimited")
                      setForm({ ...form, expiresAt: null });
                  }}
                >
                  <option value="unlimited">Illimitée — à vie</option>
                  <option value="date">Jusqu’à une date</option>
                </select>
              </label>
              {dated && (
                <label>
                  Date d’expiration
                  <input
                    type="datetime-local"
                    required
                    value={
                      form.expiresAt
                        ? new Date(
                            Date.parse(form.expiresAt) -
                              new Date(form.expiresAt).getTimezoneOffset() *
                                60000,
                          )
                            .toISOString()
                            .slice(0, 16)
                        : ""
                    }
                    onChange={(e) =>
                      setForm({
                        ...form,
                        expiresAt: e.target.value
                          ? new Date(e.target.value).toISOString()
                          : null,
                      })
                    }
                  />
                </label>
              )}
              <label>
                Limite d’utilisations
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  placeholder="Illimitée"
                  value={form.maxUses ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      maxUses: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </label>
              <label>
                Propriétaire du code
                <select
                  value={form.ownerId}
                  onChange={(e) =>
                    setForm({ ...form, ownerId: e.target.value })
                  }
                >
                  <option value={data.ownerId}>Moi</option>
                  {[
                    ...data.codes.map((c: any) => ({
                      id: c.owner_id,
                      name: c.owner_name,
                    })),
                    ...members,
                    ...(selectedMember ? [selectedMember] : []),
                  ]
                    .filter(
                      (m: any, i: number, a: any[]) =>
                        m.id !== data.ownerId &&
                        a.findIndex((x) => x.id === m.id) === i,
                    )
                    .map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <label>
              Associer à un membre
              <input
                type="search"
                placeholder="Rechercher un membre par pseudo…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            {members.length > 0 && (
              <div className="promo-member-results">
                {members.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => {
                      setForm({ ...form, ownerId: m.id });
                      setSelectedMember(m);
                      setSearch("");
                    }}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            )}
            <label className="promo-check">
              <input
                type="checkbox"
                checked={form.firstPurchase}
                onChange={(e) =>
                  setForm({ ...form, firstPurchase: e.target.checked })
                }
              />
              Réservé au premier achat
            </label>
            <label className="promo-check">
              <input
                type="checkbox"
                checked={form.allowCampaign}
                onChange={(e) =>
                  setForm({ ...form, allowCampaign: e.target.checked })
                }
              />
              Autoriser avec les packs Black Friday
            </label>
            <label className="promo-check">
              <input type="checkbox" checked={form.members} onChange={(e) => setForm({ ...form, members: e.target.checked })} />
              Utilisable par tous les membres
            </label>
            <p className="promo-muted">
              La commission est calculée sur le montant réellement payé après
              réduction.
            </p>
            <button
              className="commerce-primary"
              disabled={busy || !form.ownerId}
            >
              {form.id ? "Enregistrer" : "Créer le code"}
            </button>
          </form>
          <div className="promo-codes">
            {data.codes.map((c: any) => (
              <article className="promo-card" key={c.id}>
                <header>
                  <code>{c.code}</code>
                  <span>{c.status === "active" ? "Actif" : "Désactivé"}</span>
                </header>
                <p>
                  {c.owner_name} · {c.discount_bps / 100} % de réduction ·{" "}
                  {c.bonus_bps / 100} % de crédits offerts · {c.members ? "Tous les membres" : "Compte principal"} ·{" "}
                  {c.commission_bps / 100} % de commission
                </p>
                <p className="promo-muted">
                  {c.uses} utilisation(s)
                  {c.max_uses !== null ? " / " + c.max_uses : ""} · {c.reserved}{" "}
                  paiement(s) en cours
                  {c.expires_at
                    ? " · Jusqu’au " +
                      new Date(c.expires_at).toLocaleString("fr-FR")
                    : ""}
                </p>
                <div className="promo-actions">
                  <button onClick={() => edit(c)}>Modifier</button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void run({
                        action: "status",
                        id: c.id,
                        revision: c.revision,
                        status: c.status === "active" ? "inactive" : "active",
                      })
                    }
                  >
                    {c.status === "active" ? "Désactiver" : "Activer"}
                  </button>
                  {remove === c.id ? (
                    <>
                      <button
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await run({
                              action: "status",
                              id: c.id,
                              revision: c.revision,
                              status: "deleted",
                            })
                          )
                            setRemove(null);
                        }}
                      >
                        Confirmer la suppression
                      </button>
                      <button onClick={() => setRemove(null)}>Annuler</button>
                    </>
                  ) : (
                    <button onClick={() => setRemove(c.id)}>Supprimer</button>
                  )}
                </div>
              </article>
            ))}
          </div>
          <form
            className="promo-card promo-config"
            onSubmit={(e) => {
              e.preventDefault();
              void run({
                action: "config",
                days,
                revision: data.config.revision,
              });
            }}
          >
            <label>
              Délai avant validation des commissions (jours)
              <input
                type="number"
                min={0}
                max={365}
                required
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              />
            </label>
            <button disabled={busy}>Enregistrer le délai</button>
            <small>
              0 = sans délai d’attente ; la validation reste manuelle. Les
              commandes déjà créées conservent leur délai initial.
            </small>
          </form>
        </>
      )}
      {tab === "personal" && (
        <>
          <div className="promo-metrics">
            {[
              ["Ventes générées", data.personal.sales],
              ["Chiffre d’affaires", euro(data.personal.revenue)],
              ["En attente", euro(data.personal.pending)],
              ["Validées", euro(data.personal.validated)],
              ["Payées", euro(data.personal.paid)],
            ].map(([label, value]) => (
              <div className="promo-card" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          {data.personal.recovery > 0 && (
            <p role="alert">
              Montant à régulariser après remboursement :{" "}
              {euro(data.personal.recovery)}
            </p>
          )}
          {data.personal.codes.map((c: any) => (
            <article className="promo-card" key={c.id}>
              <h3>Mon code : {c.code}</h3>
              <p>
                {c.discount_bps / 100} % de réduction · {c.commission_bps / 100}{" "}
                % de commission
              </p>
              <div className="promo-actions">
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(c.code);
                      setNotice("Code copié.");
                    } catch {
                      setError("Copie indisponible.");
                    }
                  }}
                >
                  Copier mon code
                </button>
                <button
                  onClick={async () => {
                    try {
                      const url = new URL("/", window.location.origin);
                      url.searchParams.set("mobile", "credits");
                      url.searchParams.set("promo", c.code);
                      url.hash = "profile";
                      await navigator.clipboard.writeText(url.toString());
                      setNotice("Lien copié.");
                    } catch {
                      setError("Copie indisponible.");
                    }
                  }}
                >
                  Copier mon lien
                </button>
              </div>
            </article>
          ))}
          {!data.personal.codes.length && (
            <p>Aucun code personnel pour le moment.</p>
          )}
        </>
      )}
      {tab !== "codes" && (
        <div className="promo-transactions">
          {!transactions.length && <p>Aucune transaction pour le moment.</p>}
          {transactions.map((t: any) => (
            <article className="promo-card" key={t.order_id}>
              <header>
                <strong>{t.code}</strong>
                <span>{states[t.displayStatus] || t.displayStatus}</span>
              </header>
              <p>
                {t.buyer_name} → {t.owner_name} ·{" "}
                {new Date(t.created_at).toLocaleString("fr-FR")}
              </p>
              <div className="promo-amounts">
                <span>
                  Avant remise <b>{euro(t.gross_cents)}</b>
                </span>
                <span>
                  Montant payé <b>{euro(t.paid_cents)}</b>
                </span>
                <span>
                  Crédits <b>{t.credits}</b>
                </span>
                <span>
                  Commission <b>{euro(t.net_cents || 0)}</b>
                </span>
              </div>
              {t.refund_cents > 0 && <p>Remboursé : {euro(t.refund_cents)}</p>}
              {t.recoveryCents > 0 && (
                <p role="alert">À régulariser : {euro(t.recoveryCents)}</p>
              )}
              {t.available_at && (
                <small>
                  Validation possible à partir du{" "}
                  {new Date(t.available_at).toLocaleString("fr-FR")}
                </small>
              )}
              {t.payment_reference && (
                <p>Référence du virement : {t.payment_reference}</p>
              )}
              {tab === "transactions" && t.payment_id && (
                <div className="promo-actions">
                  {t.displayStatus === "pending" && (
                    <button
                      disabled={busy || Date.parse(t.available_at) > Date.now()}
                      onClick={() =>
                        void run({
                          action: "commission",
                          id: t.payment_id,
                          revision: t.commission_revision,
                          transition: "validate",
                        })
                      }
                    >
                      Valider
                    </button>
                  )}
                  {t.displayStatus === "validated" && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        setSettle(t);
                        setReference("");
                      }}
                    >
                      Marquer payée
                    </button>
                  )}
                  {!["paid", "cancelled"].includes(t.displayStatus) && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void run({
                          action: "commission",
                          id: t.payment_id,
                          revision: t.commission_revision,
                          transition: "cancel",
                        })
                      }
                    >
                      Annuler la commission
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {settle && (
        <div
          className="promo-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmer le paiement manuel"
        >
          <section className="promo-card">
            <h3>Confirmer le paiement manuel</h3>
            <p>
              {euro(settle.net_cents)} pour {settle.owner_name}. Enregistre
              cette opération après avoir effectué le virement.
            </p>
            <label>
              Référence du virement
              <input
                maxLength={200}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </label>
            <div className="promo-actions">
              <button onClick={() => setSettle(null)}>Annuler</button>
              <button
                className="commerce-primary"
                disabled={busy || reference.trim().length < 3}
                onClick={async () => {
                  if (
                    await run({
                      action: "commission",
                      id: settle.payment_id,
                      revision: settle.commission_revision,
                      transition: "paid",
                      reference,
                    })
                  )
                    setSettle(null);
                }}
              >
                Confirmer
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
