import "./credit-coin.css";
import { serviceCreditLabel } from "@/lib/monetization/catalog";

/** La Pièce Mentora. Sa taille vient du CSS ; l’image s’adapte toute seule. */
export function CreditCoin({ small = false, inline = false }: { small?: boolean; inline?: boolean }) {
  return (
    <span
      className={`mentora-credit-coin ${small ? "small" : ""} ${inline ? "inline" : ""}`}
      {...(inline ? { "aria-hidden": true } : { role: "img", "aria-label": "Crédits Mentora" })}
    />
  );
}

/** Un prix en crédits, avec la pièce devant. */
export function CreditPrice({ credits }: { credits: number }) {
  return <>{credits > 0 && <CreditCoin inline />}{serviceCreditLabel(credits)}</>;
}
