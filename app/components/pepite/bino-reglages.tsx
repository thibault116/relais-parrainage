"use client";
// Atelier → Bino : l'interrupteur général, tes questions et tes répliques. Chaque changement est enregistré tout de suite.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Pencil, Play as PlayIcon, Trash2, Volume2, VolumeX } from "lucide-react";
import { LINE_MAX, momentIds, moments, type BinoConfig, type Custom, type Moment } from "@/lib/pepite/config";
import { ask, learn } from "@/lib/pepite/brain";
import type { BinoAction } from "@/lib/pepite/schema";
import { Bino } from "./pepite";
import { playBino, setBinoConfig } from "./bino-config";

/** Envoie un changement ; rend vrai si c'est enregistré. */
export function useSave() {
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), lock = useRef(false);
  const save = async (action: BinoAction) => {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setError("");
    try {
      const r = await fetch("/api/admin/bino", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) }), d = await r.json().catch(() => null);
      if (!r.ok || !d?.config) { setError(d?.error || "Enregistrement impossible. Réessaie."); return false; }
      setBinoConfig(d.config);
      return true;
    } catch { setError("Pas de connexion. Rien n’a été enregistré."); return false; } finally { lock.current = false; setBusy(false); }
  };
  return { save, error, busy, setError };
}
export function Switch({ on, label, help, disabled, onChange }: { on: boolean; label: string; help: string; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="ps-switch">
      <div><b>{label}</b><p>{help}</p></div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}><i /></button>
    </div>
  );
}

/* ---- Questions ---- */
const empty: Custom = { id: "", q: "", keys: [], text: "" };
export function Questions({ config }: { config: BinoConfig }) {
  const { save, error, busy, setError } = useSave();
  const [edit, setEdit] = useState<Custom | null>(null), [sure, setSure] = useState(""), [probe, setProbe] = useState("");
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { learn(config.answers); }, [config]);
  useEffect(() => { if (edit) form.current?.querySelector<HTMLInputElement>("input")?.focus(); }, [edit?.id, !edit]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) || "").trim(), label = v("label"), href = v("href");
    if (!label !== !href) { setError("Pour un bouton, remplis son texte et son adresse, ou laisse les deux vides."); return; }
    if (await save({ action: "answer-save", answer: { id: edit?.id || "", q: v("q"), text: v("text"), keys: v("keys").split("\n").map((k) => k.trim()).filter(Boolean), ...(label ? { link: { label, href } } : {}), ...(f.get("first") ? { first: true } : {}) } })) setEdit(null);
  };
  const reply = probe.trim() ? ask(probe) : null, mine = reply && config.answers.find((a) => a.id === reply.id);
  return (
    <section className="ps-block">
      <h2>Tes questions</h2>
      <p>Écris une question et sa réponse : Bino la connaît tout de suite. Si elle ressemble à une des siennes, c’est la tienne qui passe quand on tape la même phrase.</p>
      {edit ? (
        <form ref={form} className="ps-form" onSubmit={submit} key={edit.id || "neuve"}>
          <label>La question<input name="q" defaultValue={edit.q} maxLength={120} required placeholder="Vous livrez en Belgique ?" /></label>
          <label>Sa réponse<textarea name="text" defaultValue={edit.text} maxLength={700} rows={4} required placeholder="Écris comme tu parles à un membre." /></label>
          <label>Autres façons de la poser <small>Une par ligne. Plus tu en mets, mieux il comprend.</small><textarea name="keys" defaultValue={edit.keys.join("\n")} rows={3} placeholder={"livraison belgique\nenvoyer à l’étranger"} /></label>
          <div className="ps-pair">
            <label>Texte du bouton <small>Facultatif.</small><input name="label" defaultValue={edit.link?.label} maxLength={40} placeholder="Voir les guides" /></label>
            <label>Adresse du bouton <small>/guides ou https://…</small><input name="href" defaultValue={edit.link?.href} maxLength={300} placeholder="/guides" inputMode="url" autoCapitalize="none" /></label>
          </div>
          <label className="ps-check"><input type="checkbox" name="first" defaultChecked={edit.first} />La proposer dès qu’on ouvre Bino</label>
          {error && <p role="alert" className="ps-error">{error}</p>}
          <div className="ps-go"><button type="submit" disabled={busy}>{busy ? "J’enregistre…" : "Enregistrer"}</button><button type="button" className="ps-plain" onClick={() => { setEdit(null); setError(""); }}>Annuler</button></div>
        </form>
      ) : (
        <>
          <button type="button" className="at-cta" onClick={() => { setError(""); setEdit(empty); }}>Ajouter une question</button>
          {error && <p role="alert" className="ps-error">{error}</p>}
          <ul className="ps-rows">
            {config.answers.map((a) => (
              <li key={a.id}>
                <div><b>{a.q}</b><p>{a.text}</p>{(a.link || a.first) && <small>{[a.link && `Bouton : ${a.link.label}`, a.first && "Proposée à l’ouverture"].filter(Boolean).join(". ")}</small>}</div>
                <span>
                  <button type="button" aria-label={`Modifier « ${a.q} »`} title="Modifier" onClick={() => { setError(""); setEdit(a); }}><Pencil size={18} /></button>
                  {sure === a.id
                    ? <button type="button" className="ps-sure" disabled={busy} onClick={async () => { await save({ action: "answer-delete", id: a.id }); setSure(""); }} onBlur={() => setSure("")} autoFocus>Supprimer ?</button>
                    : <button type="button" aria-label={`Supprimer « ${a.q} »`} title="Supprimer" onClick={() => setSure(a.id)}><Trash2 size={18} /></button>}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <h3>Essaie une phrase</h3>
      <label className="ps-probe"><span className="lab-sr">Phrase à essayer</span><input value={probe} onChange={(e) => setProbe(e.target.value)} maxLength={300} placeholder="Tape ce qu’un membre écrirait" /></label>
      {reply && <div className="ps-reply" aria-live="polite"><small>{mine ? "Ta réponse" : reply.id === "inconnu" ? "Il ne sait pas" : reply.id === "precise" ? "Il hésite" : "Sa réponse d’origine"}</small><p>{reply.text}</p></div>}
    </section>
  );
}

/* ---- Paroles ---- */
export function Paroles({ config }: { config: BinoConfig }) {
  const { save, error, busy, setError } = useSave(), [draft, setDraft] = useState(""), [now, setNow] = useState<Moment>("deplace");
  const m = moments[now], own = config.lines[now] ?? [], live = config.on;
  const add = async (e: FormEvent) => { e.preventDefault(); if (await save({ action: "line-add", moment: now, text: draft })) setDraft(""); };
  return (
    <section className="ps-block ps-wide">
      <h2>Ce qu’il dit tout seul</h2>
      <p>Choisis un moment, écoute ses phrases, ajoute les tiennes. Il en prend une au hasard, jamais deux fois la même de suite.</p>
      <div className="ps-say">
        <div className="ps-moods" role="group" aria-label="Moment">{momentIds.map((id) => <button type="button" key={id} aria-pressed={now === id} onClick={() => { setNow(id); setError(""); }}>{moments[id].label}</button>)}</div>
        <div className="ps-lines">
          <header><div><h3>{m.label}</h3><p>{m.when}</p></div><div className="ps-face"><Bino mood={m.mood} /></div></header>
          <button type="button" className="at-cta" disabled={!live} onClick={() => playBino({ moment: now })}>Jouer ce moment</button>
          <ul className="ps-rows">
            {[...own.map((text) => ({ text, mine: true })), ...m.lines.map((text) => ({ text, mine: false }))].map(({ text, mine }) => { const off = !mine && config.muted.includes(text); return (
              <li key={text} data-off={off || undefined}>
                <div><b>{text}</b>{mine && <small>Ajoutée par toi</small>}{off && <small>En silence</small>}</div>
                <span>
                  <button type="button" disabled={!live} aria-label={`Lui faire dire « ${text} »`} title="Écouter" onClick={() => playBino({ moment: now, text })}><PlayIcon size={18} /></button>
                  {mine ? <button type="button" disabled={busy} aria-label={`Supprimer « ${text} »`} title="Supprimer" onClick={() => void save({ action: "line-delete", moment: now, text })}><Trash2 size={18} /></button>
                    : <button type="button" disabled={busy} aria-pressed={off} aria-label={off ? `Remettre « ${text} »` : `Ne plus dire « ${text} »`} title={off ? "Remettre" : "Ne plus dire"} onClick={() => void save({ action: "line-mute", moment: now, text, muted: !off })}>{off ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>}
                </span>
              </li>
            ); })}
          </ul>
          <form className="ps-add" onSubmit={add}>
            <label><span className="lab-sr">Nouvelle phrase</span><input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={LINE_MAX} placeholder="Ta phrase, courte et drôle" /></label>
            <button type="submit" className="at-cta" disabled={busy || draft.trim().length < 2}>Ajouter</button>
          </form>
          {error && <p role="alert" className="ps-error">{error}</p>}
        </div>
      </div>
    </section>
  );
}
