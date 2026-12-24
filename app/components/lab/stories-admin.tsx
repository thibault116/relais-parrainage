"use client";
import { useCallback, useEffect, useState } from "react";
import { labApi, labUndo } from "./lab-core";
type Story = { id: string; member: string; before_text: string; after_text: string; consent_at: string; published: number };
export function StoriesAdmin() {
  const [list, setList] = useState<Story[] | null>(null),
    [gone, setGone] = useState(""),
    [error, setError] = useState("");
  const load = useCallback(() => labApi<{ stories: Story[] }>("stories").then((d) => setList(d.stories)).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  const act = (body: unknown) => labApi("", body).then(load).catch((e) => setError(e.message));
  return (
    <div className="at-narrow">
      <h1>Avant / après</h1>
      <p>Uniquement de vraies histoires, avec l’accord du membre. Un message à lui envoyer :</p>
      <blockquote>Salut ! Tu serais d’accord pour que je raconte ton avant/après sur Mentora ? Tu relis le texte avant, et je le retire dès que tu me le demandes.</blockquote>
      <form className="at-form" onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget, f = new FormData(form);
        setError("");
        void labApi("", { action: "story", member: f.get("member"), before: f.get("before"), after: f.get("after"), consent: f.get("consent") === "on" }).then(() => { form.reset(); return load(); }).catch((x) => setError(x.message));
      }}>
        <label>Nom affiché<input name="member" required minLength={2} maxLength={60} /></label>
        <label>Avant<textarea name="before" required minLength={10} maxLength={400} rows={3} placeholder="Sa situation au départ, avec ses mots" /></label>
        <label>Après<textarea name="after" required minLength={10} maxLength={400} rows={3} placeholder="Ce qui a changé, avec des faits qu’il confirme" /></label>
        <label className="at-check"><input type="checkbox" name="consent" required />Ce membre a relu ce texte et accepte sa publication.</label>
        <button className="at-cta">Ajouter cette histoire</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {list?.filter((s) => s.id !== gone).map((s) => (
        <article className="at-story" key={s.id}>
          <b>{s.member}</b><p><small>Avant</small> {s.before_text}</p><p><small>Après</small> {s.after_text}</p>
          <div className="at-row">
            <button type="button" onClick={() => void act({ action: "story-publish", id: s.id, on: !Number(s.published) })}>{Number(s.published) ? "Retirer de l’accueil d’essai" : "Montrer sur l’accueil d’essai"}</button>
            <button type="button" onClick={() => { setGone(s.id); labUndo({ text: `Histoire de ${s.member} supprimée.`, run: () => void act({ action: "story-delete", id: s.id }).then(() => setGone("")), undo: () => setGone("") }); }}>Supprimer</button>
          </div>
        </article>
      ))}
    </div>
  );
}
