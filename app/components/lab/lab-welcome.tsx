"use client";
import { useEffect } from "react";
import { labSound } from "./lab-core";
/* 41. Fin d'inscription */
export function LabWelcome({ role, rehearsal }: { role: string; rehearsal: boolean }) {
  useEffect(() => labSound("done"), []);
  const mentor = role === "mentor";
  return (
    <section className="lab-welcome">
      <div className="lab-welcome-tag" aria-hidden="true"><img src="/accueil/logo.png" alt="" /><b>{mentor ? "Parrain" : "Débutant"}</b><small>Membre Mentora</small></div>
      <h1 tabIndex={-1} ref={(el) => el?.focus()}>Bienvenue chez Mentora</h1>
      <p>{mentor ? "Ton profil est en ligne. Publie ta première prestation pour que les débutants puissent te demander." : "Ton profil est prêt. Il te reste à choisir le parrain qui va t’aider."}</p>
      <div>
        <a className="btn" href={mentor ? "/?mobile=services#workspace" : "/?mobile=marketplace#workspace"}>{mentor ? "Créer ma première prestation" : "Trouver mon parrain"}</a>
        <a className="btn secondary" href="/?mobile=profile#profile">Voir mon profil</a>
      </div>
      {rehearsal && <small>Essai : aucun compte n’a été créé, aucune réponse n’a été enregistrée.</small>}
    </section>
  );
}
