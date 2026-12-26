import "server-only";
import { query } from "../db";
import { binoAction, binoSchema, type BinoAction } from "./schema";
import { ANSWERS_MAX, LINES_MAX, defaultConfig, moments, type BinoConfig } from "./config";
// Une ligne à part dans platform_settings : les réglages de la plateforme (« main ») ne sont jamais touchés.
async function row() {
  const [r] = await query("SELECT data,revision FROM platform_settings WHERE id='bino'");
  const parsed = r ? binoSchema.safeParse(JSON.parse(String(r.data))) : null;
  if (parsed && !parsed.success) throw new Error("bino: réglages illisibles");
  return { config: (parsed?.data ?? defaultConfig) as BinoConfig, revision: r ? String(r.revision) : "" };
}
export const readBino = async () => (await row()).config;
/** Le changement demandé, ou la raison du refus. */
export function apply(c: BinoConfig, a: BinoAction): BinoConfig | string {
  if (a.action === "switch") return { ...c, [a.key]: a.value };
  if (a.action === "answer-delete") return { ...c, answers: c.answers.filter((x) => x.id !== a.id) };
  if (a.action === "answer-save") {
    const { id, ...rest } = a.answer, known = c.answers.some((x) => x.id === id);
    if (id && !known) return "Cette question a été supprimée entre-temps.";
    if (!known && c.answers.length >= ANSWERS_MAX) return `Bino peut retenir ${ANSWERS_MAX} questions. Supprimes-en une d’abord.`;
    const next = { id: id || `perso-${crypto.randomUUID()}`, ...rest };
    return { ...c, answers: known ? c.answers.map((x) => (x.id === id ? next : x)) : [next, ...c.answers] };
  }
  if (a.action === "line-mute") return moments[a.moment].lines.includes(a.text) ? { ...c, muted: a.muted ? [...new Set([...c.muted, a.text])] : c.muted.filter((l) => l !== a.text) } : "Réplique introuvable.";
  const own = c.lines[a.moment] ?? [];
  if (a.action === "line-delete") return { ...c, lines: { ...c.lines, [a.moment]: own.filter((l) => l !== a.text) } };
  if (own.includes(a.text) || moments[a.moment].lines.includes(a.text)) return "Il dit déjà cette phrase.";
  if (own.length >= LINES_MAX) return `${LINES_MAX} phrases maximum pour ce moment.`;
  return { ...c, lines: { ...c.lines, [a.moment]: [...own, a.text] } };
}
export async function changeBino(action: BinoAction, by: string): Promise<BinoConfig | string> {
  // Deux onglets ouverts : on relit et on recommence plutôt que d'effacer l'autre changement.
  for (let i = 0; i < 4; i++) {
    const { config, revision } = await row(), next = apply(config, action);
    if (typeof next === "string") return next;
    const values = [JSON.stringify(next), crypto.randomUUID(), new Date().toISOString(), by];
    const done = revision
      ? await query("UPDATE platform_settings SET data=$1,revision=$2,updated_at=$3,updated_by=$4 WHERE id='bino' AND revision=$5 RETURNING id", [...values, revision])
      : await query("INSERT INTO platform_settings(id,data,revision,updated_at,updated_by) VALUES('bino',$1,$2,$3,$4) ON CONFLICT(id) DO NOTHING RETURNING id", values);
    if (done.length) return next;
  }
  return "Un autre changement est en cours. Réessaie.";
}
export { binoAction };
