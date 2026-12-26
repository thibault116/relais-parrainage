import assert from "node:assert/strict";
import { ask, answer, entries, learn, match, question, starters } from "../lib/pepite/brain";
import { LINE_MAX, defaultConfig, momentGroups, momentIds, moments, pick, type Edit } from "../lib/pepite/config";
import { binoAction, binoSchema } from "../lib/pepite/schema";
import { bonnet } from "../lib/pepite/noel";
import { clips } from "../lib/pepite/motion";
import { binoMarkup } from "../lib/pepite/rig";
const says: [string, string][] = [
  ["comment j'achète des crédits ?", "acheter-credits"], ["acheter credit", "acheter-credits"], ["je veux recharger mon compte", "acheter-credits"],
  ["c koi les crédits", "credits"], ["jai payé mais jai pas recu mes credits", "credits-pas-recus"], ["combien il me reste de crédits", "solde"],
  ["je veux réserver une prestation", "reserver"], ["comment anuler ma demande", "annuler"], ["je veux être remboursé", "annuler"],
  ["mon parrain répond pas", "probleme-prestation"], ["je me suis fait arnaquer", "probleme-prestation"], ["je cherche un parrain", "trouver-parrain"],
  ["comment devenir parrain", "devenir-parrain"], ["comment retirer mon argent", "gains"], ["ou mettre mon iban", "gains"],
  ["comment créer une prestation", "creer-prestation"], ["les guides sont où", "guides"], ["je débute, je commence par quoi", "se-lancer"],
  ["où trouver des articles à revendre", "sourcing"], ["mes annonces font zéro vue", "photos"], ["quelle imprimante acheter pour les colis", "materiel"],
  ["comment savoir si c'est un faux", "authentique"], ["je dois déclarer aux impôts ?", "impots"], ["faut une micro entreprise ?", "impots"],
  ["combien on peut gagner", "revenus"], ["mot de passe oublié", "mot-de-passe"], ["jai oublié mon mdp", "mot-de-passe"],
  ["les notifications marchent pas", "notifications"], ["installer sur iphone", "installer"], ["relier mon discord", "discord"],
  ["supprimer mon compte", "masquer-profil"], ["changer ma photo de profil", "profil"], ["signaler quelqu'un", "signaler"],
  ["le site bug", "bug"], ["je veux parler à un humain", "humain"], ["salut", "bonjour"], ["Bonjour !", "bonjour"], ["merci beaucoup", "merci"],
  ["t'es qui", "qui"], ["c'est qui bino", "qui"], ["pourquoi tu as des lunettes", "lunettes"], ["tu es une ia ?", "ia"], ["raconte moi une blague", "blague"], ["comment laisser un avis", "avis"],
  ["mode sombre", "apparence"], ["c'est quoi mentora", "mentora"], ["c'est gratuit ?", "gratuit"], ["parain verifier ca veut dire quoi", "verifie"],
  ["comment ecrire a quelqu'un", "messages"], ["je suis perdu", "tutoriel"], ["notifcations", "notifications"],
  ["comment on paye sur le site", "acheter-credits"], ["le parrain a refusé ma demande je récupere mes crédits ?", "annuler"], ["les crédits expirent ?", "expiration"],
  ["comment utiliser un code promo", "code-promo"], ["vinted a bloqué mon compte", "vinted"], ["comment vendre sur vinted", "photos"], ["j'arrive pas a me connecter", "mot-de-passe"],
  ["je recois pas mes gains", "gains"], ["aide moi", "bonjour"], ["ptdr", "rire"], ["jveux arreter", "masquer-profil"], ["comment fixer un prix", "creer-prestation"], ["ya une appli ?", "installer"], ["comment me connecter avec discord", "se-connecter"], ["je veux me connecter sans mot de passe", "se-connecter"], ["j ai pas recu le code", "se-connecter"], ["je veux relier discord", "discord"],
  ["comment vendre ailleurs que sur vinted", "poster-partout"], ["c'est quoi klork", "poster-partout"], ["publier sur plusieurs plateformes", "poster-partout"], ["je veux vendre sur leboncoin aussi", "poster-partout"],
];
const wrong = says.map(([q, id]) => [q, id, ask(q).id, match(q).slice(0, 3).map((m) => `${m.id} ${m.score.toFixed(2)}`).join(", ")]).filter(([, id, got]) => id !== got);
for (const w of wrong) console.log("✗", w.join(" | "));
assert.equal(wrong.length, 0, `${wrong.length} question(s) mal comprises sur ${says.length}`);
for (const q of ["quelle est la capitale du pérou", "recette de la tarte aux pommes", "météo demain", "asdfgh", "qui a gagné le match hier", "écris moi un poème sur la mer", "quel temps fait il à paris", "qui est le président", "code wifi du voisin"]) assert.equal(ask(q).id, "inconnu", `« ${q} » devrait rester sans réponse, reçu ${ask(q).id} (${match(q)[0]?.score.toFixed(2)})`);
assert.equal(ask("").id, "inconnu"); assert.equal(ask("???").id, "inconnu"); assert.ok(ask("a".repeat(5000)).id);
const ids = new Set(entries.map((e) => e.id));
assert.equal(ids.size, entries.length, "identifiant en double");
for (const e of entries) {
  for (const n of [...(e.next ?? []), ...(e.mentor?.next ?? [])]) assert.ok(ids.has(n) && n !== e.id, `${e.id} → ${n}`);
  for (const role of ["beginner", "mentor"] as const) { const a = answer(e.id, role); assert.ok(a.text.length > 10); for (const l of a.links ?? []) assert.match(l.href, /^(\/|https:\/\/)/); if (a.mood) assert.ok(a.mood in clips); }
  assert.equal(ask(e.q).id, e.id, `la question proposée « ${e.q} » ne mène pas à ${e.id} mais à ${ask(e.q).id}`);
}
for (const s of ["home", "credits", "payouts", "marketplace", "services", "requests", "guides", "messages", "settings", "edit", "profile", "inconnu"]) for (const r of ["beginner", "mentor"] as const) for (const id of starters(s, r, true)) assert.ok(question(id));
for (const id of starters("", "beginner", false)) assert.ok(question(id));
for (const [name, c] of Object.entries(clips)) for (let i = 0; i <= 40; i++) { const m = binoMarkup(c.f(i / 40)); assert.ok(!/NaN|undefined|Infinity/.test(m), `${name} ${i}`); }
// Les questions et répliques ajoutées par le compte principal.
learn([{ id: "perso-1", q: "Vous livrez en Belgique ?", keys: ["envoi belgique"], text: "Oui, ça marche.", link: { label: "Guides", href: "/guides" }, first: true }, { id: "perso-2", q: "Comment acheter des crédits ?", keys: [], text: "Ma réponse à moi." }]);
assert.equal(ask("vous livrez en belgique").id, "perso-1"); assert.equal(ask("envoi en Belgique svp").id, "perso-1"); assert.equal(ask("Comment acheter des crédits ?").id, "perso-2");
assert.equal(starters("home", "beginner", true)[0], "perso-1"); assert.equal(starters("home", "beginner", true).length, 4);
const still = says.filter(([q, id]) => ask(q).id !== id && ask(q).id !== "perso-2").length; assert.ok(still <= 2, `${still} questions d’origine perdues`);
learn([]); assert.equal(ask("comment acheter des crédits ?").id, "acheter-credits");
for (const m of momentIds) { assert.ok(moments[m].mood in clips); assert.ok(moments[m].lines.length >= 3); for (const l of moments[m].lines) assert.ok(l.length <= LINE_MAX, l); let last = ""; for (let i = 0; i < 40; i++) { const l = pick(m, defaultConfig, last); assert.ok(l && l !== last); last = l; } }
assert.equal(pick("bord", { ...defaultConfig, muted: moments.bord.lines }), ""); assert.equal(pick("bord", { ...defaultConfig, muted: moments.bord.lines, lines: { bord: ["À moi"] } }), "À moi");
assert.ok(binoSchema.safeParse(defaultConfig).success);
// Des réglages enregistrés avant l'édition des réponses d'origine restent lisibles.
{ const old = binoSchema.safeParse({ on: true, talk: true, answers: [], lines: {}, muted: [] }); assert.ok(old.success && old.data.off.length === 0); }
// Chaque réponse d'origine peut être ouverte puis enregistrée telle quelle.
const asEdit = (e: (typeof entries)[number]): Edit => ({ q: e.q, keys: [], text: e.text, steps: e.steps ?? [], links: e.links ?? [], ...(e.mentor ? { mentor: { text: e.mentor.text ?? e.text, steps: e.mentor.steps ?? [], links: e.mentor.links ?? [] } } : {}) });
for (const e of entries) { const r = binoAction.safeParse({ action: "answer-edit", id: e.id, edit: asEdit(e) }); assert.ok(r.success, `${e.id} : ${r.error?.issues[0]?.message}`); }
{ const e = entries.find((x) => x.id === "reserver")!, w = { ...asEdit(e), q: "On réserve comment ?", text: "Texte réécrit.", steps: [] };
  learn([], { reserver: w }, ["blague"]);
  assert.equal(ask("on réserve comment").id, "reserver"); assert.equal(ask("je veux réserver une prestation").text, "Texte réécrit."); assert.equal(answer("reserver").steps, undefined); assert.ok(answer("reserver", "mentor").steps!.length > 0);
  assert.notEqual(ask("raconte moi une blague").id, "blague"); for (const x of entries) if (x.id !== "blague") for (const r of ["beginner", "mentor"] as const) assert.ok(!answer(x.id, r).next?.includes("blague"));
  learn([]); assert.equal(ask("raconte moi une blague").id, "blague"); }
assert.deepEqual(momentGroups.flatMap(([, m]) => m).sort(), [...momentIds].sort());
assert.equal(pick("bord", { ...defaultConfig, muted: moments.bord.lines.slice(1), swaps: { bord: { [moments.bord.lines[0]]: "Réécrite" } } }), "Réécrite");
const save = (href: string) => binoAction.safeParse({ action: "answer-save", answer: { id: "", q: "Question", keys: [], text: "Réponse", link: { label: "Voir", href } } }).success;
for (const h of ["/guides", "https://exemple.fr/a"]) assert.ok(save(h), h); for (const h of ["javascript:alert(1)", "//mal.fr", "/\\mal.fr", "http://exemple.fr", "https://a:b@mal.fr", "guides"]) assert.ok(!save(h), h);
for (const [d, on] of [[[2026, 11, 26], true], [[2027, 0, 1, 23, 59], true], [[2027, 0, 2], false]] as [[number, number, number], boolean][]) assert.equal(bonnet(new Date(...d)), on);
assert.ok(binoMarkup({ noel: true }).includes("#ec2f4b") && !binoMarkup({}).includes("#ec2f4b"));
console.log(`bino : ${says.length} questions comprises, ${entries.length} réponses, ${Object.keys(clips).length} animations`);
