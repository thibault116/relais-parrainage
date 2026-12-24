"use client";
import { useState } from "react";
import { RealSite } from "./atelier-nav";
import { HoldButton, PasswordInput, labReceipt, labUndo } from "./lab-core";
export function PracticeLogin() {
  const [done, setDone] = useState("");
  return (
    <div className="at-narrow">
      <h1>Essayer la création de compte</h1>
      <p>Ce formulaire ne crée rien et n’envoie rien. Invente un mot de passe, n’utilise pas le tien.</p>
      <form className="at-form" onSubmit={(e) => { e.preventDefault(); setDone("Tout est bon : le vrai formulaire aurait créé le compte."); }}>
        <label>Prénom ou pseudo<input name="essai-nom" required minLength={2} maxLength={40} autoComplete="off" /></label>
        <label>Adresse e-mail<input name="essai-email" type="email" required autoComplete="off" /></label>
        <label>Mot de passe<PasswordInput fresh force name="essai-code" required minLength={12} maxLength={128} autoComplete="off" /></label>
        <button className="at-cta">Créer mon compte d’essai</button>
        {done && <p role="status">{done}</p>}
      </form>
      <ul className="at-tips"><li>Tape <code>motdepasse123</code> : il doit être refusé, car déjà piraté.</li><li>Écris un e-mail sans @, puis change de champ : l’erreur s’affiche, et disparaît dès que tu corriges.</li><li>Valide avec un champ vide : il tremble.</li></ul>
      <h2>Autres essais sans risque</h2>
      <div className="at-row">
        <button type="button" onClick={() => labReceipt({ title: "Crédits ajoutés", lines: [["Crédits reçus", "exemple"], ["Nouveau solde", "exemple"]], total: ["Payé", "0,00 €"], stamp: "Essai" })}>Voir un reçu d’essai</button>
        <button type="button" onClick={() => labUndo({ text: "Action d’essai lancée.", run: () => setDone("L’action d’essai est partie."), undo: () => setDone("Action d’essai annulée à temps.") })}>Essayer « Annuler »</button>
        <HoldButton type="button" onHold={() => setDone("Appui long réussi : l’action risquée serait partie.")}>Essayer l’appui long</HoldButton>
      </div>
      <RealSite />
    </div>
  );
}
