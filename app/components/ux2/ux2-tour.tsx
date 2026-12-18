"use client";
// Parcours de test privé (appareil du propriétaire uniquement) : bascule Avant / Après et checklist.
import { useEffect, useState } from "react";
import { setUx2 } from "./ux2-core";

const DONE_KEY = "mentora-ux2-tested";
const HIDE_KEY = "mentora-ux2-tour-hidden";

const steps = [
  {
    n: 7,
    title: "Bouton principal toujours au même endroit",
    before: "Le bouton « Enregistrer » est tout en bas du formulaire : il faut descendre pour le trouver.",
    after: "Sur téléphone, il reste collé en bas à droite, au-dessus de la barre de navigation.",
    how: "Ouvre ton profil, puis « Modifier ». Fais défiler : le bouton reste visible.",
    url: "/?mobile=profile#workspace",
  },
  {
    n: 8,
    title: "Libellés au-dessus des champs",
    before: "Le texte d’exemple dans le champ ressemble au libellé et disparaît quand tu tapes.",
    after: "Le libellé est bien visible au-dessus, et le texte d’exemple est plus discret.",
    how: "Dans « Modifier mon profil », tape dans un champ : tu sais toujours ce que tu remplis.",
    url: "/?mobile=profile#workspace",
  },
  {
    n: 9,
    title: "Messages d’erreur qui aident",
    before: "« Veuillez renseigner ce champ » ou « Une erreur est survenue. »",
    after: "« Remplis « Quelques mots sur toi » pour continuer. » ou une consigne claire (vérifier la connexion, réessayer…).",
    how: "Dans « Modifier mon profil », vide un champ obligatoire puis enregistre.",
    url: "/?mobile=profile#workspace",
  },
  {
    n: 10,
    title: "Bouton grisé expliqué",
    before: "Un bouton grisé ne fait rien quand on le touche.",
    after: "Une bulle explique pourquoi il est inactif et quoi faire.",
    how: "Dans Découvrir, touche « Précédent » sur la première page, ou un bouton grisé d’un formulaire incomplet.",
    url: "/?mobile=home#workspace",
  },
  {
    n: 11,
    title: "Progression visible",
    before: "Déjà en place : l’inscription et l’onboarding affichent « Étape 2 sur 4 ».",
    after: "La progression est mise en avant : barre plus visible, étape en cours plus lisible.",
    how: "Regarde l’onboarding de profil (ou l’inscription sur un autre appareil).",
    url: "/?mobile=profile#workspace",
  },
  {
    n: 12,
    title: "Confirmation de chaque action",
    before: "Après une action, rien ne confirme que c’est fait.",
    after: "Un petit message en haut : « Message envoyé ✓ », « Profil enregistré ✓ », « Favoris mis à jour ✓ »…",
    how: "Envoie un message, enregistre ton profil ou ajoute un favori.",
    url: "/?mobile=messages#workspace",
  },
  {
    n: 13,
    title: "Pages vides utiles",
    before: "« Aucune notification pour le moment. » et c’est tout.",
    after: "Une explication courte et un bouton pour agir (« Découvrir des membres »…).",
    how: "Ouvre Profils enregistrés, Notifications ou Messages quand ils sont vides.",
    url: "/?mobile=saved#workspace",
  },
  {
    n: 14,
    title: "Retour au même endroit",
    before: "Au retour en arrière, la liste repart tout en haut.",
    after: "Tu reviens exactement où tu étais dans la liste.",
    how: "Dans Découvrir, descends, ouvre un profil, puis reviens en arrière.",
    url: "/?mobile=home#workspace",
  },
  {
    n: 15,
    title: "Supprimer mis à part",
    before: "« Supprimer la conversation » est collé aux actions courantes.",
    after: "Il est séparé par une ligne, en rouge, en bas du menu.",
    how: "Ouvre une conversation, puis le menu « … ».",
    url: "/?mobile=messages#workspace",
  },
  {
    n: 16,
    title: "Lignes plus courtes, écrans plus aérés",
    before: "Les paragraphes prennent toute la largeur sur ordinateur.",
    after: "Les textes sont limités à une largeur confortable, avec plus d’interligne.",
    how: "Ouvre l’aide ou un guide, de préférence sur ordinateur.",
    url: "/?mobile=help#workspace",
  },
  {
    n: 17,
    title: "Réaction immédiate au toucher",
    before: "Sur iPhone, certains boutons ne réagissent visuellement qu’après le chargement.",
    after: "Chaque bouton s’assombrit dès que tu le touches.",
    how: "Touche n’importe quel bouton ou onglet.",
    url: "/?mobile=home#workspace",
  },
  {
    n: 18,
    title: "Animations plus sobres",
    before: "Transitions entre écrans plus longues.",
    after: "Transitions plus courtes et plus douces ; le rebond natif en bas de page est conservé.",
    how: "Passe d’un onglet à l’autre dans la barre du bas.",
    url: "/?mobile=home#workspace",
  },
];

export function Ux2Tour({ on }: { on: boolean }) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(DONE_KEY) || "[]"));
      setHidden(sessionStorage.getItem(HIDE_KEY) === "1");
    } catch {}
  }, []);
  const toggle = (n: number) => {
    const next = done.includes(n) ? done.filter((x) => x !== n) : [...done, n];
    setDone(next);
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(next));
    } catch {}
  };
  if (hidden) return null;
  return (
    <>
      <button className="ux2-tour-pill" onClick={() => setOpen(true)} aria-haspopup="dialog">
        Parcours UX · {on ? "Après" : "Avant"}
        <small>
          {done.length}/{steps.length}
        </small>
      </button>
      {open && (
        <div className="ux2-tour" role="dialog" aria-modal="true" aria-label="Parcours de test UX">
          <div className="ux2-tour-backdrop" onClick={() => setOpen(false)} />
          <section className="ux2-tour-sheet">
            <header>
              <div>
                <strong>Parcours UX privé</strong>
                <p>Visible uniquement sur ton appareil. Les membres ne voient rien.</p>
              </div>
              <button className="ux2-tour-close" onClick={() => setOpen(false)} aria-label="Fermer le parcours">
                ✕
              </button>
            </header>
            <div className="ux2-tour-switch" role="group" aria-label="Version affichée">
              <button aria-pressed={!on} onClick={() => setUx2(false)}>
                Avant
              </button>
              <button aria-pressed={on} onClick={() => setUx2(true)}>
                Après
              </button>
            </div>
            <p className="ux2-tour-tip">
              Teste un point en « Après », puis repasse en « Avant » pour comparer. {done.length} sur {steps.length} testés.
            </p>
            <ol>
              {steps.map((s) => (
                <li key={s.n} className={done.includes(s.n) ? "done" : ""}>
                  <div className="ux2-tour-head">
                    <span>{s.n}</span>
                    <strong>{s.title}</strong>
                  </div>
                  <dl>
                    <dt>Avant</dt>
                    <dd>{s.before}</dd>
                    <dt>Après</dt>
                    <dd>{s.after}</dd>
                    <dt>Pour tester</dt>
                    <dd>{s.how}</dd>
                  </dl>
                  <div className="ux2-tour-actions">
                    <a
                      href={s.url}
                      onClick={() => setOpen(false)}
                    >
                      Aller à l’écran
                    </a>
                    <label>
                      <input type="checkbox" checked={done.includes(s.n)} onChange={() => toggle(s.n)} />
                      Testé
                    </label>
                  </div>
                </li>
              ))}
            </ol>
            <button
              className="ux2-tour-hide"
              onClick={() => {
                try {
                  sessionStorage.setItem(HIDE_KEY, "1");
                } catch {}
                setHidden(true);
              }}
            >
              Masquer le bouton jusqu’à la prochaine ouverture de l’app
            </button>
          </section>
        </div>
      )}
    </>
  );
}
