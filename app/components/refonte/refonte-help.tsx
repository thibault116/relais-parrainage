"use client";
// Refonte progressive (Claude) : écran « Aide » de l'interface privée memberUiV2.
// FAQ existante du site, puis bouton pour refaire le tutoriel de départ.
import { ChevronRight, Play, Sparkles } from "lucide-react";
import { PublicFAQ } from "../public-home";
import "./refonte.css";

export function RefonteHelp({
  onTutorial,
  onTutorials,
}: {
  onTutorial: () => void;
  onTutorials: () => void;
}) {
  return (
    <section className="rf-page rf-help" aria-labelledby="rf-help-title">
      <span className="rf-eyebrow">Les réponses utiles</span>
      <h1 id="rf-help-title" className="rf-page-title">FAQ</h1>
      <div className="rf-faq">
        <PublicFAQ />
      </div>
      <div className="rf-panel rf-tuto">
        <span className="rf-empty-ic"><Sparkles /></span>
        <strong>Tu es perdu ?</strong>
        <p>Refais le tutoriel de départ pour retrouver chaque bouton de ton espace.</p>
        <button className="rf-btn primary rf-block" onClick={onTutorial}>
          <Play size={16} />Refaire le tutoriel de départ
        </button>
        <button className="rf-btn ghost rf-block" onClick={onTutorials}>
          Voir les tutoriels détaillés<ChevronRight size={16} />
        </button>
      </div>
    </section>
  );
}
