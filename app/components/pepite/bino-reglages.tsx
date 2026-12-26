"use client";
// Espace administrateur → Bino : tout ce qu'il répond et tout ce qu'il dit se réécrit ici. Rien d'origine n'est perdu : « Remettre l'original » y revient.
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, Pencil, Play as PlayIcon, Plus, RotateCcw, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { LINE_MAX, momentGroups, moments, type BinoConfig, type Custom, type Edit, type Moment, type Version } from "@/lib/pepite/config";
import { ask, entries, learn, normalize, type Entry } from "@/lib/pepite/brain";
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
/** Deux touches pour supprimer : la première prévient. */
function Remove({ label, busy, onRemove }: { label: string; busy: boolean; onRemove: () => void }) {
  const [sure, setSure] = useState(false);
  return sure
    ? <button type="button" className="ps-sure" disabled={busy} onClick={onRemove} onBlur={() => setSure(false)} autoFocus>Supprimer ?</button>
    : <button type="button" aria-label={label} title="Supprimer" onClick={() => setSure(true)}><Trash2 size={18} /></button>;
}

/* ---- Réponses ---- */
const lines = (v: FormDataEntryValue | null) => String(v || "").split("\n").map((k) => k.trim()).filter(Boolean);
const versionOf = (v: { text?: string; steps?: string[]; links?: Version["links"] }, text = ""): Version => ({ text: v.text ?? text, steps: v.steps ?? [], links: v.links ?? [] });
const original = (e: Entry): Edit => ({ q: e.q, keys: [], ...versionOf(e), ...(e.mentor ? { mentor: versionOf(e.mentor, e.text) } : {}) });
/** Lit les boutons du formulaire. Une ligne à moitié remplie n'est pas devinée : on la signale. */
function readLinks(f: FormData, p: string) {
  const labels = f.getAll(`${p}label`), hrefs = f.getAll(`${p}href`);
  const all = labels.map((l, i) => ({ label: String(l).trim(), href: String(hrefs[i] ?? "").trim() }));
  return { links: all.filter((l) => l.label && l.href), half: all.some((l) => !l.label !== !l.href) };
}
function Fields({ p, value, max }: { p: string; value: Version; max: number }) {
  const seq = useRef(value.links.length), [rows, setRows] = useState(() => value.links.map((l, i) => ({ ...l, key: i })));
  return (
    <>
      <label>Sa réponse<textarea name={`${p}text`} defaultValue={value.text} maxLength={700} rows={5} required placeholder="Écris comme tu parles à un membre." /></label>
      {max > 1 && <label>Étapes <small>Facultatif. Une par ligne, elles seront numérotées.</small><textarea name={`${p}steps`} defaultValue={value.steps.join("\n")} rows={value.steps.length ? value.steps.length + 2 : 2} /></label>}
      <fieldset>
        <legend>Boutons <small>Adresse : une page du site (/guides) ou un lien https://…</small></legend>
        {rows.map((l) => (
          <div className="ps-link" key={l.key}>
            <input name={`${p}label`} aria-label="Texte du bouton" defaultValue={l.label} maxLength={40} placeholder="Voir les guides" />
            <input name={`${p}href`} aria-label="Adresse du bouton" defaultValue={l.href} maxLength={300} placeholder="/guides" inputMode="url" autoCapitalize="none" />
            <button type="button" className="es-icon" aria-label="Retirer ce bouton" title="Retirer" onClick={() => setRows(rows.filter((x) => x.key !== l.key))}><X size={18} /></button>
          </div>
        ))}
        {rows.length < max && <button type="button" className="es-btn soft" onClick={() => setRows([...rows, { label: "", href: "", key: seq.current++ }])}><Plus size={17} />Ajouter un bouton</button>}
      </fieldset>
    </>
  );
}
function Editor({ title, tag, children, onBack, onSubmit, error, busy, saved, extra }: { title: string; tag: string; children: ReactNode; onBack: () => void; onSubmit: (f: FormData) => void; error: string; busy: boolean; saved: boolean; extra?: ReactNode }) {
  const top = useRef<HTMLDivElement>(null);
  // Sur téléphone, la réponse remplace la liste : on arrive en haut, pas au milieu.
  useEffect(() => { if (window.innerWidth <= 900) window.scrollTo({ top: 0, behavior: "instant" }); top.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="es-card ps-editor" ref={top} tabIndex={-1} aria-label={title}>
      <button type="button" className="es-btn soft ps-back" onClick={onBack}><ArrowLeft size={17} />Toutes les réponses</button>
      <div className="es-title"><h2>{title}</h2><small className="es-tag">{tag}</small></div>
      <form className="ps-form" onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)); }}>
        {children}
        {error && <p role="alert" className="es-error">{error}</p>}
        <div className="ps-save"><button type="submit" className="es-btn" disabled={busy}>{busy ? "J’enregistre…" : "Enregistrer"}</button>{extra}<span role="status">{saved && !error ? "Enregistré" : ""}</span></div>
      </form>
    </div>
  );
}
type Row = { id: string; q: string; text: string; words: string; mine?: boolean; changed?: boolean; off?: boolean };
const filters = [["tout", "Toutes"], ["mine", "Ajoutées"], ["changed", "Modifiées"], ["off", "En pause"]] as const;
export function Reponses({ config }: { config: BinoConfig }) {
  const { save, error, busy, setError } = useSave();
  const [open, setOpen] = useState(""), [find, setFind] = useState(""), [filter, setFilter] = useState<(typeof filters)[number][0]>("tout"), [saved, setSaved] = useState(false), [version, setVersion] = useState(0);
  const dirty = useRef(false);
  const rows: Row[] = useMemo(() => [
    ...config.answers.map((a) => ({ id: a.id, q: a.q, text: a.text, words: normalize([a.q, a.text, ...a.keys].join(" ")), mine: true })),
    ...entries.map((e) => { const w = config.edited[e.id], text = w?.text ?? e.text; return { id: e.id, q: w?.q ?? e.q, text, words: normalize([w?.q ?? e.q, text, ...e.keys, ...(w?.keys ?? [])].join(" ")), changed: !!w, off: config.off.includes(e.id) }; }),
  ], [config]);
  // La même phrase sert à filtrer la liste et à voir ce que Bino répondrait à un membre.
  const reply = useMemo(() => { learn(config.answers, config.edited, config.off); return find.trim() ? ask(find) : null; }, [config, find]);
  const needle = normalize(find).split(" ").filter(Boolean);
  const shown = rows.filter((r) => (filter === "tout" || r[filter]) && (needle.every((w) => r.words.includes(w)) || r.id === reply?.id));
  const go = (id: string) => {
    if (dirty.current && id !== open && !window.confirm("Tes changements ne sont pas enregistrés. Les abandonner ?")) return;
    dirty.current = false; setError(""); setSaved(false); setOpen(id); setVersion((v) => v + 1);
  };
  const send = async (action: BinoAction, then?: () => void) => { setSaved(false); if (await save(action)) { dirty.current = false; setSaved(true); then?.(); } };
  const custom = open === "neuve" ? { id: "", q: "", keys: [], text: "" } as Custom : config.answers.find((a) => a.id === open);
  const entry = entries.find((e) => e.id === open), first = entry && original(entry), value = entry && (config.edited[open] ?? first!), off = config.off.includes(open);
  const half = "Pour un bouton, remplis son texte et son adresse, ou retire la ligne.";
  const saveCustom = (f: FormData) => {
    const { links, half: bad } = readLinks(f, "");
    if (bad) return setError(half);
    void send({ action: "answer-save", answer: { id: custom!.id, q: String(f.get("q")), text: String(f.get("text")), keys: lines(f.get("keys")), ...(links[0] ? { link: links[0] } : {}), ...(f.get("first") ? { first: true } : {}) } }, () => { if (open === "neuve") setOpen(""); });
  };
  const saveEntry = (f: FormData) => {
    const a = readLinks(f, ""), b = readLinks(f, "m-");
    if (a.half || b.half) return setError(half);
    void send({ action: "answer-edit", id: open, edit: { q: String(f.get("q")), keys: lines(f.get("keys")), text: String(f.get("text")), steps: lines(f.get("steps")), links: a.links, ...(entry!.mentor ? { mentor: { text: String(f.get("m-text")), steps: lines(f.get("m-steps")), links: b.links } } : {}) } });
  };
  return (
    <div className="ps-split" data-open={open ? "" : undefined}>
      <div className="ps-list">
        <div className="ps-tools">
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} maxLength={300} aria-label="Chercher une réponse ou essayer une phrase" placeholder="Cherche, ou tape la phrase d’un membre" />
          <button type="button" className="es-btn" onClick={() => go("neuve")}><Plus size={18} />Ajouter</button>
        </div>
        <div className="es-chips" role="group" aria-label="Filtrer">{filters.map(([id, label]) => <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label} <small>{id === "tout" ? rows.length : rows.filter((r) => r[id]).length}</small></button>)}</div>
        {reply && <div className="ps-reply" aria-live="polite"><small>{reply.id === "inconnu" ? "Bino ne saurait pas répondre" : reply.id === "precise" ? "Bino hésiterait et proposerait plusieurs sujets" : "Bino répondrait"}</small><p>{reply.text}</p></div>}
        <ul className="ps-pick">
          {shown.map((r) => (
            <li key={r.id}><button type="button" aria-current={open === r.id ? "true" : undefined} onClick={() => go(r.id)}><b>{r.q}</b><span>{r.text}</span>{(r.mine || r.changed || r.off) && <small>{[r.mine && "Ajoutée par toi", r.changed && "Modifiée", r.off && "En pause"].filter(Boolean).join(", ")}</small>}</button></li>
          ))}
        </ul>
        {!shown.length && <p className="es-note">Aucune réponse ici.</p>}
      </div>
      <div className="ps-pane" onInput={() => { dirty.current = true; setSaved(false); }} onClick={(e) => { if ((e.target as Element).closest("fieldset button")) { dirty.current = true; setSaved(false); } }}>
        {custom ? (
          <Editor key={open + version} title={custom.id ? custom.q : "Nouvelle question"} tag="Ajoutée par toi" onBack={() => go("")} onSubmit={saveCustom} {...{ error, busy, saved }}
            extra={custom.id && <span className="ps-acts"><Remove label="Supprimer cette question" busy={busy} onRemove={() => void send({ action: "answer-delete", id: custom.id }, () => setOpen(""))} /></span>}>
            <label>La question<input name="q" defaultValue={custom.q} maxLength={120} required placeholder="Vous livrez en Belgique ?" /></label>
            <Fields p="" value={versionOf({ text: custom.text, links: custom.link ? [custom.link] : [] })} max={1} />
            <label>Autres façons de la poser <small>Une par ligne. Plus tu en mets, mieux il comprend.</small><textarea name="keys" defaultValue={custom.keys.join("\n")} rows={3} placeholder={"livraison belgique\nenvoyer à l’étranger"} /></label>
            <label className="ps-check"><input type="checkbox" name="first" defaultChecked={custom.first} />La proposer dès qu’on ouvre Bino</label>
          </Editor>
        ) : entry && value ? (
          <Editor key={open + version} title={value.q} tag={config.edited[open] ? "Modifiée" : "D’origine"} onBack={() => go("")} onSubmit={saveEntry} {...{ error, busy, saved }}
            extra={config.edited[open] && <button type="button" className="es-btn soft" disabled={busy} onClick={() => void send({ action: "answer-reset", id: open }, () => setVersion((v) => v + 1))}><RotateCcw size={17} />Remettre l’original</button>}>
            <Switch on={!off} disabled={busy} label="Il donne cette réponse" help="En pause, il fait comme s’il ne la connaissait pas." onChange={(v) => void save({ action: "answer-off", id: open, off: !v })} />
            <label>La question<input name="q" defaultValue={value.q} maxLength={120} required /></label>
            {entry.live === "balance" && <p className="es-note">Le solde exact du membre s’ajoute tout seul devant ta réponse.</p>}
            <div className={entry.mentor ? "ps-versions" : undefined}>
              <div className="ps-form">{entry.mentor && <h3>Pour un débutant</h3>}<Fields p="" value={value} max={4} /></div>
              {entry.mentor && <div className="ps-form"><h3>Pour un parrain</h3><Fields p="m-" value={value.mentor ?? first!.mentor!} max={4} /></div>}
            </div>
            <label>Autres façons de la poser <small>Une par ligne. Il comprend déjà : {entry.keys.slice(0, 5).join(", ")}…</small><textarea name="keys" defaultValue={value.keys.join("\n")} rows={3} /></label>
          </Editor>
        ) : (
          <div className="es-card ps-none"><Bino mood="point" /><h2>Choisis une réponse à changer</h2><p>Touche une question dans la liste. Tu peux réécrire le texte, les étapes et les boutons, ou la mettre en pause.</p></div>
        )}
      </div>
    </div>
  );
}

/* ---- Phrases ---- */
type Line = { from: string; text: string; mine: boolean };
export function Paroles({ config }: { config: BinoConfig }) {
  const { save, error, busy, setError } = useSave(), [draft, setDraft] = useState(""), [now, setNow] = useState<Moment>("deplace"), [edit, setEdit] = useState<{ from: string; text: string } | null>(null);
  const m = moments[now], swaps = config.swaps[now] ?? {}, live = config.on;
  const all: Line[] = [...(config.lines[now] ?? []).map((text) => ({ from: text, text, mine: true })), ...m.lines.map((from) => ({ from, text: swaps[from] ?? from, mine: false }))];
  const pick = (id: Moment) => { setNow(id); setError(""); setEdit(null); };
  const add = async (e: FormEvent) => { e.preventDefault(); if (await save({ action: "line-add", moment: now, text: draft })) setDraft(""); };
  const change = async (e: FormEvent) => { e.preventDefault(); if (edit && await save({ action: "line-edit", moment: now, from: edit.from, text: edit.text })) setEdit(null); };
  return (
    <div className="ps-say">
      <label className="ps-moment">Moment<select value={now} onChange={(e) => pick(e.target.value as Moment)}>{momentGroups.map(([group, ids]) => <optgroup key={group} label={group}>{ids.map((id) => <option key={id} value={id}>{moments[id].label}</option>)}</optgroup>)}</select></label>
      <div className="ps-list ps-moments">
        {momentGroups.map(([group, ids]) => <section key={group}><h3>{group}</h3>{ids.map((id) => <button type="button" key={id} aria-current={now === id ? "true" : undefined} onClick={() => pick(id)}>{moments[id].label}<small>{moments[id].lines.length + (config.lines[id]?.length ?? 0)}</small></button>)}</section>)}
      </div>
      <div className="es-card">
        <header className="ps-when"><div className="ps-face"><Bino mood={m.mood} /></div><div><h2>{m.label}</h2><p>{m.when} Il prend une phrase au hasard, jamais deux fois la même de suite.</p></div><button type="button" className="es-btn soft" disabled={!live} onClick={() => playBino({ moment: now })}><PlayIcon size={17} />Jouer ce moment</button></header>
        <form className="ps-add" onSubmit={add}>
          <input aria-label="Nouvelle phrase" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={LINE_MAX} placeholder="Ajoute une phrase, courte et drôle" />
          <button type="submit" className="es-btn" disabled={busy || draft.trim().length < 2}><Plus size={18} />Ajouter</button>
        </form>
        {error && <p role="alert" className="es-error">{error}</p>}
        <ul className="ps-rows">
          {all.map(({ from, text, mine }) => { const off = !mine && config.muted.includes(from), changed = !mine && text !== from; return (
            <li key={(mine ? "+" : "") + from} data-off={off || undefined}>
              {edit?.from === from ? (
                <form className="ps-add" onSubmit={change}>
                  <input aria-label="Réécrire la phrase" value={edit.text} onChange={(e) => setEdit({ from, text: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setEdit(null); }} maxLength={LINE_MAX} autoFocus />
                  <button type="submit" className="es-btn" disabled={busy || edit.text.trim().length < 2}>Enregistrer</button>
                  <button type="button" className="es-btn soft" onClick={() => { setEdit(null); setError(""); }}>Annuler</button>
                </form>
              ) : <>
                <div><b>{text}</b>{(mine || changed || off) && <small>{[mine && "Ajoutée par toi", changed && "Modifiée", off && "En silence"].filter(Boolean).join(", ")}</small>}</div>
                <span className="ps-acts">
                  <button type="button" disabled={!live} aria-label={`Lui faire dire « ${text} »`} title="Écouter" onClick={() => playBino({ moment: now, text })}><PlayIcon size={18} /></button>
                  <button type="button" aria-label={`Modifier « ${text} »`} title="Modifier" onClick={() => { setError(""); setEdit({ from, text }); }}><Pencil size={18} /></button>
                  {changed && <button type="button" disabled={busy} aria-label={`Remettre l’original de « ${text} »`} title="Remettre l’original" onClick={() => void save({ action: "line-reset", moment: now, from })}><RotateCcw size={18} /></button>}
                  {mine ? <Remove label={`Supprimer « ${text} »`} busy={busy} onRemove={() => void save({ action: "line-delete", moment: now, text })} />
                    : <button type="button" disabled={busy} aria-pressed={off} aria-label={off ? `Remettre « ${text} »` : `Ne plus dire « ${text} »`} title={off ? "Remettre" : "Ne plus dire"} onClick={() => void save({ action: "line-mute", moment: now, text: from, muted: !off })}>{off ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>}
                </span>
              </>}
            </li>
          ); })}
        </ul>
      </div>
    </div>
  );
}
