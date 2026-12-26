"use client";
// La première rencontre : Bino se présente, une seule fois par compte.
import { Bino } from "./pepite";
import "./pepite.css";
import "./scenes.css";
export function BinoSalut({ titleId, onDone }: { titleId: string; onDone: () => void }) {
  return (
    <div className="bino bs">
      <Bino mood="wave" follow />
      <h2 id={titleId}>Salut, moi c’est Bino !</h2>
      <p>J’habite dans Mentora maintenant. Une question sur les crédits, les prestations ou les guides ? Clique sur moi, je te réponds tout de suite.</p>
      <p>Tu peux me glisser où tu veux. Si tu m’oublies un moment, je me range sur le côté. Évite juste de trop me secouer.</p>
      <button type="button" className="btn" onClick={onDone} autoFocus>Enchanté, Bino</button>
      <small>Tu peux me masquer dans Paramètres → Général.</small>
    </div>
  );
}
