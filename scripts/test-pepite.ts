import assert from "node:assert/strict";
import { ask, answer, entries, match, question, starters } from "../lib/pepite/brain";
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
  ["je recois pas mes gains", "gains"], ["aide moi", "bonjour"], ["ptdr", "rire"], ["jveux arreter", "masquer-profil"], ["comment fixer un prix", "creer-prestation"], ["ya une appli ?", "installer"],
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
console.log(`bino : ${says.length} questions comprises, ${entries.length} réponses, ${Object.keys(clips).length} animations`);
