import { z } from "zod";
import { LINE_MAX, momentIds, type Moment } from "./config";
const moment = z.enum(momentIds as [Moment, ...Moment[]]);
const line = z.string().trim().min(2, "Écris au moins deux lettres.").max(LINE_MAX, `${LINE_MAX} caractères maximum : sa bulle est petite.`);
/** Une page du site (« /guides ») ou une adresse https. Rien d'autre ne peut devenir un bouton. */
const href = z.string().trim().max(300).refine((v) => { if (/^\/(?![/\\])/.test(v)) return true; try { const u = new URL(v); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; } }, "L’adresse du bouton doit commencer par / ou par https://");
const answer = z.object({
  id: z.string().max(60),
  q: z.string().trim().min(3, "Écris la question.").max(120, "La question est trop longue (120 caractères maximum)."),
  keys: z.array(z.string().trim().min(2).max(80, "Une des autres façons de demander est trop longue.")).max(15, "15 autres façons de demander maximum."),
  text: z.string().trim().min(3, "Écris la réponse.").max(700, "La réponse est trop longue (700 caractères maximum)."),
  link: z.object({ label: z.string().trim().min(2, "Écris le texte du bouton.").max(40, "Le texte du bouton est trop long."), href }).optional(),
  first: z.boolean().optional(),
}).strict();
export const binoSchema = z.object({
  on: z.boolean(), talk: z.boolean(), answers: z.array(answer),
  lines: z.partialRecord(moment, z.array(z.string())), muted: z.array(z.string()),
});
export const binoAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("switch"), key: z.enum(["on", "talk"]), value: z.boolean() }).strict(),
  z.object({ action: z.literal("answer-save"), answer }).strict(),
  z.object({ action: z.literal("answer-delete"), id: z.string().max(60) }).strict(),
  z.object({ action: z.literal("line-add"), moment, text: line }).strict(),
  z.object({ action: z.literal("line-delete"), moment, text: z.string().max(200) }).strict(),
  z.object({ action: z.literal("line-mute"), moment, text: z.string().max(200), muted: z.boolean() }).strict(),
]);
export type BinoAction = z.infer<typeof binoAction>;
