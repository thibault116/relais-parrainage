"use client";
import { useState } from "react";
import { Check } from "lucide-react";
import { ReviewForm, Stars } from "./lab-commerce";
/* Simulation : le vrai formulaire d'avis, avec une aide inventée. Rien n'est envoyé. */
const service = "Relire mes 5 dernières annonces";
export function ReviewDemo() {
  const [review, setReview] = useState<{ rating: number; body: string } | null>(null);
  return (
    <div className="at-review">
      <h1>Essaie de laisser un avis</h1>
      <p>C’est une simulation : l’aide et le parrain sont inventés, rien n’est enregistré et personne d’autre ne la voit.</p>
      <div className="at-review-grid">
        <section aria-labelledby="chat-title">
          <h2 id="chat-title">Ce que voit le débutant</h2>
          <div className="at-chat">
            <header><i aria-hidden="true">P</i><div><b>Parrain d’exemple</b><small>{service}</small></div></header>
            <p className="at-in">Voilà, j’ai refait tes titres et l’ordre de tes photos. Tu me diras si ça part mieux !</p>
            <p className="at-out">Merci, c’est beaucoup plus clair.</p>
            <p className="at-state"><Check size={16} /> Aide terminée et confirmée</p>
            {review ? <div className="lab-review-done" role="status"><Stars n={review.rating} /><p>{review.body}</p><small>Ton avis est enregistré. Merci.</small></div> : <ReviewForm title={service} submit={(rating, body) => setReview({ rating, body })} />}
          </div>
        </section>
        <section aria-labelledby="public-title">
          <h2 id="public-title">Ce que voient les autres</h2>
          <p>L’avis s’affiche sur la page de la prestation et sur le profil du parrain.</p>
          <div className="at-public" data-empty={!review || undefined}>
            <b>Avis des membres</b>
            {review ? (
              <article className="lab-reviews"><header><Stars n={review.rating} /><b>Toi (essai)</b></header><p>{review.body}</p><small>{new Date().toLocaleDateString("fr-FR", { dateStyle: "long" })}</small></article>
            ) : <p>Publie l’avis d’essai pour le voir arriver ici.</p>}
          </div>
          {review && <button type="button" className="at-link" onClick={() => setReview(null)}>Recommencer la simulation</button>}
        </section>
      </div>
    </div>
  );
}
