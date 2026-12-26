// Ce que le compte principal règle dans Atelier → Bino, et ce que Bino dit tout seul dans sa bulle.
import type { ClipName } from "./motion";
export type Custom = { id: string; q: string; keys: string[]; text: string; link?: { label: string; href: string }; first?: boolean };
/** Une réponse d'origine réécrite par le compte principal. `mentor` : seulement si elle a une version parrain. */
export type Version = { text: string; steps: string[]; links: { label: string; href: string }[] };
export type Edit = Version & { q: string; keys: string[]; mentor?: Version };
export type Moment = "bonjour" | "nuit" | "deplace" | "lance" | "rattrape" | "bord" | "secoue" | "nausee" | "vomi" | "calme" | "sommeil" | "reveil" | "retour" | "defile" | "survol" | "aurevoir" | "tape" | "ko";
export type BinoConfig = {
  /** Interrupteur général : éteint, Bino disparaît pour tout le monde. */
  on: boolean;
  /** Les petites bulles, sans ouvrir la discussion. */
  talk: boolean;
  answers: Custom[];
  /** Répliques ajoutées à la main, par moment. */
  lines: Partial<Record<Moment, string[]>>;
  /** Répliques d'origine mises en silence. */
  muted: string[];
  /** Réponses d'origine réécrites, et celles qu'il ne donne plus. */
  edited: Record<string, Edit>;
  off: string[];
  /** Répliques d'origine réécrites : phrase d'origine → la nouvelle. */
  swaps: Partial<Record<Moment, Record<string, string>>>;
};
export const defaultConfig: BinoConfig = { on: true, talk: true, answers: [], lines: {}, muted: [], edited: {}, off: [], swaps: {} };
export const LINE_MAX = 90, LINES_MAX = 25, ANSWERS_MAX = 100;
/** `soft` : il parle de lui-même, donc rarement, et jamais pendant que tu écris. */
type Info = { label: string; when: string; mood: ClipName; soft?: boolean; lines: string[] };
export const moments: Record<Moment, Info> = {
  deplace: { label: "On le change de place", when: "Tu le poses ailleurs sur l’écran.", mood: "wink", lines: ["Ah, la vue est mieux ici.", "Je paye un loyer, là aussi ?", "Tu déménages souvent les gens comme ça ?", "D’accord. Mais j’emporte mes lunettes.", "Emplacement premium, merci."] },
  lance: { label: "On le lance", when: "Tu le lâches en plein élan.", mood: "laugh", lines: ["Encore !", "Livraison express !", "J’ai pas le permis pour ça.", "Colis fragile, c’est marqué dessus !", "Atterrissage… à peu près réussi."] },
  rattrape: { label: "On le rattrape au vol", when: "Tu l’attrapes pendant qu’il glisse.", mood: "happy", lines: ["Bien rattrapé !", "Quels réflexes !", "Ouf. J’ai vu ma vie défiler."] },
  bord: { label: "On le range au bord", when: "Tu le lâches contre le bord de l’écran.", mood: "wink", lines: ["Je me fais petit.", "Je surveille d’ici.", "Au coin ? J’ai rien fait !"] },
  secoue: { label: "On le secoue", when: "Tu commences à le secouer.", mood: "tournis", lines: ["Hé, doucement !", "Je suis pas une boule à neige !", "Mes lunettes ! Mes lunettes !", "Ça tourne, ça tourne…"] },
  nausee: { label: "Il a mal au ventre", when: "Tu continues à le secouer.", mood: "malade", lines: ["Stop, j’ai mal au ventre…", "Arrête, j’ai envie de vomir.", "Je te préviens, ça remonte.", "J’aurais pas dû reprendre du dessert…"] },
  vomi: { label: "Après avoir vomi", when: "Tu l’as secoué trop longtemps.", mood: "malade", lines: ["Voilà. T’es content ?", "On n’en parle à personne, d’accord ?", "Ça va mieux. Désolé pour ton écran.", "Je t’avais prévenu…", "Oups. J’en ai mis partout.", "Bon… qui passe la serpillière ?"] },
  tape: { label: "On le tape", when: "Tu cliques plusieurs fois de suite sur lui.", mood: "aie", lines: ["Aïe !", "Hé ! Pas les lunettes !", "Même pas mal. Enfin… si.", "Je vais le dire à mon parrain !", "C’est pas un buzzer !", "Tu tapes comme un débutant."] },
  ko: { label: "Il est K.-O.", when: "Tu l’as tapé une dizaine de fois.", mood: "ko", lines: ["Je vois des pièces partout…", "Maman ?", "Allez-y sans moi…", "C’est quoi mon prénom, déjà ?"] },
  calme: { label: "Il ne se passe rien", when: "45 secondes sans bouger.", mood: "ask", soft: true, lines: ["Tu dors ?", "Allô ? Y a quelqu’un ?", "Je compte les pixels en attendant.", "Prends ton temps, je suis bien assis."] },
  sommeil: { label: "Il s’endort", when: "Une minute et demie sans bouger.", mood: "sleep", soft: true, lines: ["Zzz… non, pas 2 € la veste…", "Zzz… livraison gratuite… Zzz…", "Juste cinq minutes…"] },
  reveil: { label: "Il se réveille", when: "Tu reviens pendant qu’il dort.", mood: "shock", lines: ["Hein ? Je dormais pas !", "Je reposais mes yeux. Les deux.", "Quelle heure il est ?"] },
  bonjour: { label: "Première visite du jour", when: "Une fois par jour.", mood: "wave", soft: true, lines: ["Salut ! Bien dormi ?", "Te revoilà ! On fait quoi aujourd’hui ?", "Prêt ? J’ai nettoyé mes lunettes."] },
  nuit: { label: "Tard le soir", when: "Entre 23 h et 5 h, une fois par visite.", mood: "sleep", soft: true, lines: ["Il est tard… même moi je bâille.", "Encore debout ? Moi aussi.", "Une dernière page, et au lit."] },
  retour: { label: "Tu reviens sur l’onglet", when: "Après au moins une minute ailleurs.", mood: "wave", soft: true, lines: ["Ah, te revoilà !", "T’étais où ? J’ai gardé ta place.", "J’ai touché à rien, promis."] },
  defile: { label: "Tu fais défiler très vite", when: "Beaucoup de page en deux secondes.", mood: "tournis", soft: true, lines: ["Doucement, j’ai le tournis !", "T’as tout lu, là ? Vraiment ?", "Ça va vite pour mes lunettes."] },
  survol: { label: "La souris reste sur lui", when: "Deux secondes et demie, sans cliquer.", mood: "wink", soft: true, lines: ["Clique, je mords pas.", "Oui ? Une question ?", "Ça chatouille."] },
  aurevoir: { label: "Tu fermes la discussion", when: "Après lui avoir posé une question.", mood: "wave", lines: ["Je reste dans le coin.", "À plus !", "Si t’as un doute, tu sais où je suis."] },
};
/** Rangés comme on les cherche dans les réglages. */
export const momentGroups: [string, Moment[]][] = [
  ["Quand on joue avec lui", ["deplace", "lance", "rattrape", "bord", "secoue", "nausee", "vomi", "tape", "ko"]],
  ["Quand il s’ennuie", ["calme", "sommeil", "reveil"]],
  ["Pendant la visite", ["bonjour", "nuit", "retour", "defile", "survol", "aurevoir"]],
];
export const momentIds = Object.keys(moments) as Moment[];
/** Une réplique au hasard, jamais deux fois la même de suite. */
export function pick(moment: Moment, config: BinoConfig, last = "", rnd = Math.random): string {
  const all = [...moments[moment].lines.filter((l) => !config.muted.includes(l)).map((l) => config.swaps[moment]?.[l] ?? l), ...(config.lines[moment] ?? [])], pool = all.filter((l) => l !== last), from = pool.length ? pool : all;
  return from[Math.floor(rnd() * from.length)] ?? "";
}
