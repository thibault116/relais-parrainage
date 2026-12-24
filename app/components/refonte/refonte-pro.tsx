"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { ArrowRight, Check, Layers, ShieldCheck } from "lucide-react";
import { blackFridayEndsAt, blackFridayRemaining } from "@/lib/monetization/black-friday";
import type { rechargeOffers } from "@/lib/monetization/catalog";
import { CreditCoin } from "../credit-coin";
import { PackCompare, PackExamples, useBestPack, usePackServices } from "../lab/lab-commerce";
// Owner-only design preview. Three corner sizes, nothing else: controls 12px, cards 20px, full pills.
export function proCorner(value: string) {
  if (value.includes("%")) return value;
  if (value.includes("var(")) return "20px";
  return value.replace(/(\d*\.?\d+)px/g, (all, n) => (+n === 0 ? all : +n <= 14 ? "12px" : +n < 40 ? "20px" : "999px"));
}
function restyle(rules: CSSRuleList, undo: (() => void)[]) {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSStyleRule) {
      const { style } = rule,
        before = style.getPropertyValue("border-radius"),
        after = before && proCorner(before);
      if (after && after !== before) {
        const priority = style.getPropertyPriority("border-radius");
        style.setProperty("border-radius", after, priority);
        undo.push(() => style.setProperty("border-radius", before, priority));
      }
    }
    if ("cssRules" in rule) restyle((rule as CSSGroupingRule).cssRules, undo);
  }
}
export function ProDesign() {
  useLayoutEffect(() => {
    const done = new Set<CSSStyleSheet>(),
      undo: (() => void)[] = [];
    const apply = () => {
      for (const sheet of Array.from(document.styleSheets)) {
        if (done.has(sheet)) continue;
        try {
          restyle(sheet.cssRules, undo);
          done.add(sheet);
        } catch {
          /* External fonts cannot be read and define no corners. */
        }
      }
    };
    document.body.classList.add("pro-ui");
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true });
    document.addEventListener("load", apply, true);
    return () => {
      observer.disconnect();
      document.removeEventListener("load", apply, true);
      document.body.classList.remove("pro-ui");
      undo.forEach((f) => f());
    };
  }, []);
  return null;
}
const format = (n: number) => n.toLocaleString("fr-FR");
const money = (n: number) => (n / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
// Offered credits valued at the price paid per credit in the same pack, rounded up to whole euros (6, 10, 18, 31).
export const offeredEuros = (p: { cents: number; purchasedCredits: number; bonusCredits: number }) => Math.ceil((p.bonusCredits * p.cents) / p.purchasedCredits / 100);
const uses = ["Pour une première prestation", "Pour avancer régulièrement", "Pour aller plus loin", "Pour les grands projets"];
export function CreditPricing({ offers, onSelect }: { offers: typeof rechargeOffers; onSelect: (id: string) => void }) {
  // « Le plus choisi » seulement quand les ventes le prouvent, sinon un simple conseil.
  const best = useBestPack(),
    services = usePackServices();
  const badge = (name: string, i: number) => (best ? (best === name ? "Le plus choisi" : "") : i === 2 ? "Conseillé" : "");
  const [left, setLeft] = useState<ReturnType<typeof blackFridayRemaining> | null>(null);
  useEffect(() => {
    const update = () => setLeft(blackFridayRemaining());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);
  const two = (n: number) => String(n).padStart(2, "0");
  return (
    <section className="pro-pricing" aria-label="Packs de crédits">
      <header>
        <h2>
          Passe au niveau <em>supérieur.</em>
        </h2>
        <p>Recharge tes crédits et réserve l’aide d’un parrain, quand tu en as besoin.</p>
        <p className="pro-deadline">
          {left?.expired ? (
            "Nouveaux tarifs de lancement : des prix simples, sans abonnement."
          ) : (
            <>
              <b>Bonus Black Friday</b> jusqu’au <time dateTime={blackFridayEndsAt}>4 décembre, 23 h 59</time>
              {left && <span role="timer">{`${left.days} j ${two(left.hours)}:${two(left.minutes)}:${two(left.seconds)}`}</span>}
            </>
          )}
        </p>
      </header>
      <div className="pro-packs">
        {offers.map((p, i) => (
          <article key={p.id} className={badge(p.name, i) ? "chosen" : ""}>
            {badge(p.name, i) && <span className="pro-best">{badge(p.name, i)}</span>}
            <div className="pro-coins" aria-hidden="true">
              {Array.from({ length: i + 1 }, (_, n) => (
                <CreditCoin key={n} />
              ))}
            </div>
            <h3>{p.name}</h3>
            <small>{uses[i]}</small>
            <strong>
              {format(p.credits)} <span>crédits</span>
            </strong>
            {p.bonusCredits > 0 && (
              <p>
                {format(p.purchasedCredits)} <b>+ {format(p.bonusCredits)} offerts</b>
                <em>soit {offeredEuros(p)} € de crédits offerts</em>
              </p>
            )}
            <div className="pro-price">{money(p.cents)}</div>
            <button disabled={!left} onClick={() => onSelect(p.id)} aria-label={`Choisir le pack ${p.name}, ${format(p.credits)} crédits pour ${money(p.cents)}`}>
              Choisir <ArrowRight size={17} />
            </button>
          </article>
        ))}
      </div>
      {!!services?.length && <PackExamples offers={offers} services={services} />}
      {services && <PackCompare offers={offers} services={services} marked={offers.find((p, i) => badge(p.name, i))?.id} />}
      <ul>
        <li>
          <Check /> <span><b>Un seul paiement</b>Aucun abonnement.</span>
        </li>
        <li>
          <ShieldCheck /> <span><b>Paiement sécurisé</b>Géré par Stripe.</span>
        </li>
        <li>
          <Layers /> <span><b>Toutes les prestations</b>Tu choisis ton parrain.</span>
        </li>
      </ul>
    </section>
  );
}
