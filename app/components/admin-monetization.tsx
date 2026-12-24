"use client";
import { HoldButton, RollingNumber, labReceipt, labUndo, useLab } from "./lab/lab-core";
import {PromoCodeField,type AppliedPromo} from "./promo-code-field";
import "./promo-affiliations.css";
import {useRolePreview} from "./role-preview";
import {serviceCreditLabel} from "@/lib/monetization/catalog";
import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, FileText, ArrowLeft, Check, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { Wallet } from "./wallet";
import { ManualBankForm, ManualBankHistory } from "./manual-bank";
import { TestSalesAcceptance } from "./test-sales-acceptance";
import {BlackFridayOffers} from "./black-friday-offers";
import {CreditPricing,offeredEuros} from "./refonte/refonte-pro";
import {creditSeasonAt} from "@/lib/monetization/black-friday";
import {CreditPromotion} from "./credit-promotion";
import { CreditCoin } from "./credit-coin";
import { openServiceChat } from "./service-conversations";
import {
  creditSeasons,
  adminCreditOffer,
  defaultCreditSeason,
  rechargeOffers,
  creditsSlider,
  sliderCredits,
  maxServiceCredits,
  servicePriceCents,
  type CreditSeason,
} from "@/lib/monetization/catalog";
import type { serviceSchema } from "@/lib/monetization/store";
import { LoyaltyEditor } from "./loyalty";
import type { z } from "zod";
type Service = z.infer<typeof serviceSchema>;
type Booking = {
  id: string;
  snapshot: Service;
  credits: number;
  payout_cents: number;
  test_booking?:number;
  status: string;
};
type Data = {
  mode: "test" | "live";
  owner:boolean;
  promoEnabled?:boolean;
  privateCreditsEnabled?:boolean;
  salesVersion: string;
  configured: boolean;
  provider?:{ready:boolean;message:string;canRepairWebhook?:boolean}|null;
  balance: number;
  payoutRate: number;
  needsCreditTransition: boolean;
  services: { id: string; data: Service }[];
  bookings: Booking[];
  ledger: { delta: number; kind: string; created_at: string }[];
  payments: {
    id: string;
    amount: number;
    credits: number;
    invoice_url: string | null;
    created_at: string;
  }[];
};
const euro = (c: number) =>
  (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const blank: Service = {
  title: "",
  description: "",
  category: "Autre",
  duration: 0,
  calls: 0,
  followup: "",
  availability: "À convenir",
  credits: 500,
  capacity: 5,
  published: false,
};
const statuses: Record<string, string> = {
  reserved: "En attente",
  accepted: "En cours",
  completion_pending: "Confirmation du débutant attendue",
  completed: "Terminée",
  refunded: "Remboursée",
  declined: "Refusée",
  cancelled: "Annulée",
};
export function AdminMonetization({
  initialTab = "wallet",
  dedicated = false,
  previewBalance = 0,
  realPreview = false,
  pro = false,
}: {
  initialTab?: string;
  dedicated?: boolean;
  previewBalance?: number;
  realPreview?: boolean;
  pro?: boolean;
}) {
  const preview=useRolePreview();
  const [storedData, setData] = useState<Data | null>(null),
    [tab, setTab] = useState(initialTab),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [season, setSeason] = useState<CreditSeason>(defaultCreditSeason),
    [accepted, setAccepted] = useState(false),
    [panel, setPanel] = useState(""),
    [editing, setEditing] = useState(false),
    [form, setForm] = useState<Service>(blank),
    [editId, setEditId] = useState<string | undefined>(),
    [uploading, setUploading] = useState(false);
  const data:Data|null=preview?(realPreview?(storedData?{...storedData,owner:false,promoEnabled:false,privateCreditsEnabled:false}:null):{owner:false,mode:"live",salesVersion:"",configured:false,balance:previewBalance,payoutRate:1.6,needsCreditTransition:false,services:[],bookings:[],ledger:[],payments:[]}):storedData;
  const lab=useLab(),[removed,setRemoved]=useState<string[]>([]);
  // Reçu animé : une seule fois par paiement, au retour de Stripe.
  useEffect(()=>{
    const last=storedData?.payments[0];
    if(!lab||preview||!storedData||!last||Date.now()-Date.parse(last.created_at)>900000)return;
    try{if(localStorage.getItem("mentora-lab-receipt")===last.id)return;localStorage.setItem("mentora-lab-receipt",last.id);}catch{return;}
    labReceipt({title:"Crédits ajoutés",lines:[["Crédits reçus",last.credits.toLocaleString("fr-FR")],["Nouveau solde",storedData.balance.toLocaleString("fr-FR")]],total:["Payé",euro(last.amount)],stamp:"Payé"});
  },[lab,preview,storedData]);
  const [promoReady,setPromoReady]=useState(true);
  const [appliedPromo,setAppliedPromo]=useState<AppliedPromo|null>(null);
  const checkoutKeys=useRef<Record<string,string>>({});
  const [purchaseOpen,setPurchaseOpen]=useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const view = ["plans", "billing", "pricing"].includes(tab) ? "wallet" : tab;
  useEffect(()=>{
    if(!purchaseOpen)return;
    const elements:HTMLElement[]=[];
    let parent=dialog.current?.parentElement;
    while(parent){elements.push(parent);parent=parent.parentElement;}
    const saved=elements.map(el=>({el,overflow:el.style.overflow,overscroll:el.style.overscrollBehavior}));
    for(const {el} of saved){el.style.overflow="hidden";el.style.overscrollBehavior="none";}
    const stopBackground=(event:TouchEvent)=>{if(!dialog.current?.contains(event.target as Node))event.preventDefault();};
    document.addEventListener("touchmove",stopBackground,{passive:false});
    return()=>{document.removeEventListener("touchmove",stopBackground);for(const {el,overflow,overscroll} of saved){el.style.overflow=overflow;el.style.overscrollBehavior=overscroll;}};
  },[purchaseOpen]);

  const load = useCallback(async () => {
    if(preview&&!realPreview)return;
    const r = await fetch("/api/admin/monetization", { cache: "no-store" }),
      d = await r.json();
    if (!r.ok) throw Error(d.error);
    setData(d);
  }, [preview,realPreview]);
  useEffect(() => setTab(initialTab), [initialTab]);
  useEffect(()=>{if(data?.owner&&new URLSearchParams(window.location.search).get("creditSeason")==="black-friday")setSeason("black-friday");},[data?.owner]);

  useEffect(() => {
    let active = true;
    void load().catch((e) => {
      if (active) setError(e.message);
    });
    const refresh = () => void load().catch(() => {});
    window.addEventListener("focus", refresh);
    window.addEventListener("mentora-bank-changed", refresh);
    window.addEventListener("mentora-billing-updated", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.removeEventListener("mentora-bank-changed", refresh);
      window.removeEventListener("mentora-billing-updated", refresh);
    };
  }, [load]);
  async function send(body: Record<string, unknown>) {
    if (preview) {setError("Aperçu en lecture seule.");return false;}
    if (busy) return false;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await fetch("/api/admin/monetization", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...body,
            returnTo: "credits",
            ...(body.action === "checkout"
              ? { acceptedTermsVersion: data?.salesVersion }
              : {}),
          }),
        }),
        d = await r.json();
      if (!r.ok) throw Error(d.error);
      if (d.url) {
        window.location.assign(d.url);
        return true;
      }
      await load();
      window.dispatchEvent(new Event("mentora-billing-updated"));
      window.dispatchEvent(new Event("mentora-bank-changed"));
      setMessage(d.message || "Enregistré.");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function upload(file?: File) {
    if (!file || preview) return;
    setUploading(true);
    setError("");
    try {
      const f = new FormData();
      f.set("file", file);
      const r = await fetch("/api/admin/prestations", {
          method: "POST",
          body: f,
        }),
        d = await r.json();
      if (!r.ok) throw Error(d.error);
      setForm((v) => ({ ...v, image: d.id }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  const toggle = (p: string) => setPanel((v) => (v === p ? "" : p));
  const field = <K extends keyof Service>(key: K, value: Service[K]) =>
    setForm((v) => ({ ...v, [key]: value }));
  async function decision(id: string, transition: string) {
    if(busy||preview)return;
    setBusy(true);setError("");
    try {
      const r=await fetch("/api/admin/prestations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"decision",id,transition})});
      const d=await r.json();
      if(!r.ok)throw Error(d.error);
      openServiceChat(id);
    } catch(e) { setError((e as Error).message); }
    finally {setBusy(false);}
  }
  if (!data)
    return <p role="status">{error || "Chargement…"}</p>;
  const completed = data.bookings.filter((b) => b.status === "completed"&&!b.test_booking),
    ongoing = data.bookings.filter((b) =>
      ["accepted", "completion_pending"].includes(b.status),
    );
  const offers=rechargeOffers.filter(p=>p.season===creditSeasonAt()),Offers=pro?CreditPricing:BlackFridayOffers;
  const purchaseOffers=[...offers,...(data.privateCreditsEnabled&&!preview?[adminCreditOffer]:[])];
  if(view==="payouts"&&data.owner)return <Wallet/>;
  return (
    <section className="commerce-screen private-credit-system">
      {!dedicated && (
        <nav className="service-request-tabs">
          {[
            ["wallet", "Crédits"],
            ["services", "Prestations"],
            ["payouts", data.owner?"Wallet":"Rémunération"],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                setEditing(false);
              }}
              className={view === id ? "selected" : ""}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      <header>
        <h1>
          {editing
            ? editId
              ? "Modifier la prestation"
              : "Créer une prestation"
            : view === "services"
              ? "Mes prestations"
              : view === "payouts"
                ? "Ma rémunération"
                : "Mes crédits"}
        </h1>
        <small>
          {view === "services" ? "Publie, modifie ou masque tes prestations." : data.mode === "test"
            ? "TEST PRIVÉ · Aucun paiement réel"
            : data.owner?null:"Paiement sécurisé"}
        </small>
      </header>
      {view!=="services"&&data.mode==="live"&&data.provider&&!data.provider.ready&&<p role="status">{data.provider.message}</p>}
      {view!=="services"&&data.owner&&data.mode==="live"&&data.provider?.canRepairWebhook&&<button className="commerce-row" disabled={busy} onClick={()=>void send({action:"configure-live-webhook"})}>Compléter le webhook Stripe réel</button>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {view === "wallet" && (
        <>
          {data.needsCreditTransition && (
            <button
              className="commerce-row"
              disabled={busy}
              onClick={() => void send({ action: "credits-only" })}
            >
              Appliquer le fonctionnement par crédits
            </button>
          )}
          <article className="commerce-card commerce-balance">
            <CreditCoin />
            <strong><RollingNumber value={data.balance} /> crédits</strong>
            <span>{"Solde actuel"}</span>
          </article>

          <Offers offers={offers} onSelect={id=>{checkoutKeys.current={};setAppliedPromo(null);setPanel(id);setAccepted(false);setError("");dialog.current?.showModal();setPurchaseOpen(true);}}/>
          {data.privateCreditsEnabled&&!preview&&<button className="commerce-row" onClick={()=>{checkoutKeys.current={};setAppliedPromo(null);setPanel(adminCreditOffer.id);setAccepted(false);setError("");dialog.current?.showModal();setPurchaseOpen(true);}}><CreditCoin/><span>10 000 crédits</span><strong>1 €</strong></button>}
          <button className="commerce-row" onClick={() => toggle("history")}>
            <FileText size={20} />
            Historique des crédits
          </button>
          {panel === "history" && (
            <div className="commerce-history">
              {data.ledger.map((l, i) => (
                <article key={i}>
                  <span>
                    {l.kind}
                    <small>
                      {new Date(l.created_at).toLocaleString("fr-FR")}
                    </small>
                  </span>
                  <strong>
                    {l.delta > 0 ? "+" : ""}
                    {l.delta}
                  </strong>
                </article>
              ))}
            </div>
          )}
          <button className="commerce-row" onClick={() => toggle("payments")}>
            <FileText size={20} />
            Mes paiements
          </button>
          {panel === "payments" && (
            <div className="commerce-history">
              {data.payments.map((p) => (
                <article key={p.id}>
                  <span>
                    {p.credits} crédits · {euro(p.amount)}
                    <small>
                      {new Date(p.created_at).toLocaleDateString("fr-FR")}
                    </small>
                  </span>
                  {p.invoice_url && (
                    <a href={p.invoice_url} target="_blank" rel="noreferrer">
                      Reçu
                    </a>
                  )}
                  {data.owner&&<HoldButton
                    className="commerce-row"
                    disabled={busy}
                    hold="Maintiens pour rembourser"
                    onHold={() => {
                      // L'appui maintenu remplace la question pour le compte principal.
                      if (lab || window.confirm("Demander le remboursement de ce paiement ?"))
                        void send({ action: "refund", id: p.id });
                    }}
                  >
                    Demander un remboursement
                  </HoldButton>}
                </article>
              ))}
            </div>
          )}
          <dialog
            className={`credit-purchase-dialog admin-credit-dialog`}
            onClose={()=>setPurchaseOpen(false)}
            ref={dialog}
            aria-labelledby="credit-purchase-title"
          >
            <header>
              <h2 id="credit-purchase-title">Acheter des crédits</h2>
              <button
                className="commerce-icon"
                aria-label="Fermer"
                onClick={() => dialog.current?.close()}
              >
                ×
              </button>
            </header>
            {(() => {
              const p = purchaseOffers.find((o) => o.id === panel);
              return p ? (
                <>
                  <CreditCoin />
                  <h3>{p.id===adminCreditOffer.id?"10 000 crédits":`Pack ${p.name}`}</h3>
                  <p>
                    {p.credits.toLocaleString("fr-FR")} crédits ·{" "}
                    {euro(p.cents)}
                  </p>
                  {pro&&"bonusCredits"in p&&p.bonusCredits>0&&<p className="pro-offered">dont {p.bonusCredits.toLocaleString("fr-FR")} crédits offerts, soit {offeredEuros(p)} €</p>}
                  <p>
                    {data.mode === "test"
                      ? "Paiement Stripe en mode test"
                      : "Paiement sécurisé"}
                  </p>
                  {data.promoEnabled&&!preview&&<PromoCodeField key={p.id} offer={p.id} onChange={setAppliedPromo} onReady={setPromoReady}/>}
                  <TestSalesAcceptance
                    live={data.mode === "live"}
                    checked={accepted}
                    onChange={setAccepted}
                  />
                  {error && <p role="alert">{error}</p>}
                  <button
                    className="commerce-primary"
                    disabled={busy || !accepted || !data.configured || !!data.promoEnabled&&!promoReady}
                    onClick={() =>
                      void send({
                        action: "checkout",
                        offer: p.id,
                        key: checkoutKeys.current[p.id+":"+(appliedPromo?.offer===p.id?appliedPromo.code:"")] ||= crypto.randomUUID(),
                        ...(appliedPromo?.offer===p.id&&data.promoEnabled?{promoCode:appliedPromo.code,promoRevision:appliedPromo.revision,promoPaidCents:appliedPromo.paidCents}:{}),
                      })
                    }
                  >
                    Payer {euro(appliedPromo?.offer===p.id&&data.promoEnabled?appliedPromo.paidCents:p.cents)}
                  </button>
                  {!data.configured && <p>{preview?"Aperçu en lecture seule.":"Le paiement est indisponible."}</p>}
                </>
              ) : null;
            })()}
          </dialog>
        </>
      )}
      {view === "services" && (
        <>
          {editing ? (
            <>
              <button
                className="commerce-row"
                onClick={() => setEditing(false)}
              >
                <ArrowLeft size={18} />
                Mes prestations
              </button>
              <form
                className="commerce-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await send({ action: "save", id: editId, service: form }))
                    setEditing(false);
                }}
              >
                <label>
                  Titre
                  <input
                    minLength={4}
                    maxLength={100}
                    required
                    value={form.title}
                    onChange={(e) => field("title", e.target.value)}
                  />
                </label>
                <label>
                  Description
                  <textarea
                    minLength={20}
                    maxLength={5000}
                    required
                    rows={5}
                    value={form.description}
                    onChange={(e) => field("description", e.target.value)}
                  />
                </label>
                <label>
                  Image (facultatif)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading}
                    onChange={(e) => void upload(e.target.files?.[0])}
                  />
                </label>
                {form.image && (
                  <>
                    <img
                      className="service-editor-image"
                      src={`/api/admin/prestations?image=${form.image}`}
                      alt="Image de la prestation"
                    />
                    <button
                      type="button"
                      className="commerce-row"
                      onClick={() => field("image", "")}
                    >
                      Retirer l’image
                    </button>
                  </>
                )}
                <label>
                  Nombre de crédits (0 = gratuit)
                  <input
                    type="number"
                    required
                    min={0}
                    max={maxServiceCredits}
                    value={form.credits}
                    onChange={(e) => field("credits", Number(e.target.value))}
                  />
                </label>
                <label>
                  Jauge du prix
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    step={1}
                    value={creditsSlider(form.credits)}
                    onChange={(e) =>
                      field("credits", sliderCredits(Number(e.target.value)))
                    }
                  />
                </label>
                <p className="service-euro-preview">{form.credits===0?"Prestation gratuite":<>Ta rémunération prévue : {euro(Math.round(form.credits*data.payoutRate))}.</>}</p>
                <label className="service-visibility-toggle">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={form.published}
                    onChange={(e) => field("published", e.target.checked)}
                  />
                  <span className="service-switch-track" aria-hidden="true"/>
                  <span>Visible sur mon profil et dans les prestations</span>
                </label>
                <button
                  className="commerce-primary"
                  disabled={busy || uploading}
                >
                  Enregistrer
                </button>
              </form>
            </>
          ) : (
            <>
              <button
                className="commerce-primary"
                data-premium-target="services-add"
                onClick={() => {
                  setForm(blank);
                  setEditId(undefined);
                  setEditing(true);
                }}
              >
                <Plus />
                Ajouter une prestation
              </button>
              <div className="mentor-services-summary"><span>{data.services.length} prestation{data.services.length>1?"s":""}</span><span>{data.services.filter(s=>s.data.published).length} visible{data.services.filter(s=>s.data.published).length>1?"s":""}</span></div>
              {!data.services.length && <div className="commerce-card mentor-service-empty"><h2>Ta première prestation</h2><p>Un titre, une description, un prix en crédits. Publie-la quand tu es prêt.</p></div>}
              <div className="mentor-service-list">{data.services.filter((s) => !removed.includes(s.id)).map((s) => (
                <article className="commerce-card mentor-service-card" key={s.id}>
                  <div className="mentor-service-card-heading"><div><h2>{s.data.title}</h2><span className={s.data.published ? "service-public-state" : "service-hidden-state"}>{s.data.published ? "Visible" : "Masquée"}</span></div>
                  <label className="service-visibility-toggle service-visibility-compact">
                    <input type="checkbox" role="switch" aria-label={`Rendre ${s.data.title} visible`} checked={s.data.published} disabled={busy} onChange={e=>void send({action:"save",id:s.id,service:{...s.data,published:e.target.checked}})}/>
                    <span className="service-switch-track" aria-hidden="true"/>
                  </label></div>
                  {s.data.image && (
                    <img
                      className="service-editor-image"
                      src={`/api/admin/prestations?image=${s.data.image}`}
                      alt=""
                    />
                  )}
                  <p className="mentor-service-description">{s.data.description}</p>
                  <p className="mentor-service-price">
                    {serviceCreditLabel(s.data.credits)} ·{" "}
                    {euro(Math.round(s.data.credits * data.payoutRate))} pour
                    toi
                  </p>
                  <div className="mentor-service-actions">
                  <button
                    className="commerce-row"
                    onClick={() => {
                      setForm(s.data);
                      setEditId(s.id);
                      setEditing(true);
                    }}
                  >
                    <Pencil size={16}/>Modifier
                  </button>
                  <button
                    className="commerce-row danger"
                    disabled={busy}
                    onClick={() => {
                      if (!lab) return void send({ action: "delete", id: s.id });
                      const back = () => setRemoved((l) => l.filter((x) => x !== s.id));
                      setRemoved((l) => [...l, s.id]);
                      labUndo({ text: `« ${s.data.title} » supprimée.`, run: () => void send({ action: "delete", id: s.id }).then((ok) => { if (!ok) back(); }), undo: back });
                    }}
                  >
                    <Trash2 size={16}/>Supprimer
                  </button>
                  </div>
                </article>
              ))}</div>
              <h2>Prestations en cours</h2>
              {ongoing.length ? (
                ongoing.map((b) => (
                  <article className="commerce-card" key={b.id}>
                    <h3>{b.snapshot.title}</h3>
                    <p>{statuses[b.status]}</p>
                    <button
                      className="commerce-row"
                      onClick={() => openServiceChat(b.id)}
                    >
                      <MessageCircle size={18} />
                      Ouvrir la conversation
                    </button>
                    {b.status === "accepted" && (
                      <button
                        className="commerce-primary"
                        disabled={busy}
                        onClick={() => void decision(b.id, "complete")}
                      >
                        Prestation terminée
                      </button>
                    )}
                  </article>
                ))
              ) : (
                <p>Aucune prestation en cours.</p>
              )}
              <LoyaltyEditor readOnly={!!preview} />
            </>
          )}
        </>
      )}
      {view === "payouts" && !preview && (
        <>
          <ManualBankForm />
          <button className="commerce-row" onClick={() => toggle("earnings")}>
            Historique des rémunérations
          </button>
          {panel === "earnings" && (
            <div className="commerce-history">
              {completed.length ? (
                completed.map((b) => (
                  <article key={b.id}>
                    <span>{b.snapshot.title}</span>
                    <strong>{euro(b.payout_cents)}</strong>
                  </article>
                ))
              ) : (
                <p>Aucune prestation terminée.</p>
              )}
            </div>
          )}
          <button className="commerce-row" onClick={() => toggle("bookings")}>
            Historique des réservations
          </button>
          {panel === "bookings" && (
            <div className="commerce-history">
              {data.bookings.map((b) => (
                <article key={b.id}>
                  <span>
                    {b.snapshot.title}
                    <small>{statuses[b.status] || b.status}</small>
                  </span>
                  <strong>{serviceCreditLabel(b.credits)}</strong>{data.mode==="test"&&b.status==="completed"&&<button className="commerce-row" disabled={busy} onClick={()=>void send({action:"booking",id:b.id,transition:"refund"})}>Restituer les crédits de test</button>}
                </article>
              ))}
            </div>
          )}
          <button
            className="commerce-row"
            onClick={() => toggle("withdrawals")}
          >
            Mes retraits
          </button>
          {panel === "withdrawals" && <ManualBankHistory />}
        </>
      )}
    </section>
  );
}
