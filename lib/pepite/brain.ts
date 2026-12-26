// Ce que Bino sait répondre. (Le dossier garde le nom de la première mascotte, Pépite.)
// Tout est écrit à la main d'après le fonctionnement réel du site : rien n'est inventé.
// Pour ajouter une réponse : une entrée dans `entries`. `keys` = mots ou groupes de mots que les membres tapent.
// Pour brancher une IA plus tard : remplacer ask() par un appel serveur qui renvoie la même forme (Reply).
import { discordInviteUrl } from "../discord-invite";
import type { ClipName } from "./motion";
import type { Custom, Edit } from "./config";
export type Role = "beginner" | "mentor";
export type Link = { label: string; href: string };
export type Reply = { id: string; text: string; steps?: string[]; links?: Link[]; next?: string[]; mood?: ClipName; live?: "balance" };
type Body = Omit<Reply, "id" | "next">;
export type Entry = Body & { id: string; q: string; keys: string[]; next?: string[]; mentor?: Partial<Body> & { next?: string[] } };

const go = (label: string, screen: string, hash = "workspace"): Link => ({ label, href: `/?mobile=${screen}#${hash}` });
const settings = (label: string, section: string): Link => ({ label, href: `/?mobile=settings&settingsSection=${section}#profile` });
const discord: Link = { label: "Ouvrir le Discord", href: discordInviteUrl };
const guide = (label: string, slug: string): Link => ({ label, href: `/guides/${slug}` });

export const entries: Entry[] = [
  { id: "mentora", q: "C’est quoi Mentora ?", keys: ["c est quoi mentora", "mentora c est quoi", "a quoi sert mentora", "a quoi sert le site", "comment ca marche", "fonctionnement", "expliquer le site", "concept", "presentation"], text: "Mentora met en relation des débutants en achat-revente et des parrains, des revendeurs qui ont déjà de l’expérience. Tu y trouves aussi une communauté et cinq guides gratuits. Mentora ne vend pas de vêtements.", links: [go("Voir les parrains", "home")], next: ["gratuit", "trouver-parrain", "guides"] },
  { id: "gratuit", q: "Mentora est gratuit ?", keys: ["gratuit", "payant", "ca coute combien", "combien ca coute", "prix mentora", "abonnement", "gratuitement", "faut payer"], text: "Le compte, la communauté et les cinq guides sont gratuits. Les prestations des parrains peuvent être payantes : leur prix en crédits est affiché avant que tu réserves. Il n’y a pas d’abonnement.", links: [go("Voir les prestations", "marketplace")], next: ["credits", "acheter-credits", "guides"] },
  { id: "credits", q: "C’est quoi les crédits ?", keys: ["credit", "c est quoi les credits", "a quoi servent les credits", "monnaie", "jeton"], text: "Les crédits sont la monnaie de Mentora. Tu en achètes, puis tu les utilises pour réserver la prestation d’un parrain. Ils restent sur ton compte et ne se transfèrent pas à un autre membre.", links: [go("Voir mes crédits", "credits")], next: ["acheter-credits", "reserver", "solde"] },
  { id: "solde", q: "Combien j’ai de crédits ?", keys: ["mon solde", "solde", "combien j ai de credits", "combien de credits j ai", "credits restants", "il me reste combien"], live: "balance", text: "Ton solde est affiché en haut de l’écran, à côté de la cloche.", links: [go("Voir mes crédits", "credits")], next: ["acheter-credits", "reserver"] },
  { id: "acheter-credits", q: "Comment acheter des crédits ?", keys: ["acheter credits", "acheter des credits", "recharger", "pack", "packs", "paiement", "payer", "carte bancaire", "prix des credits", "tarif", "payer sur le site", "comment on paye", "moyen de paiement", "black friday", "promotion", "reduction"], text: "Tout se passe dans Portefeuille → Crédits.", steps: ["Choisis un pack. Son prix en euros est affiché dessus.", "Vérifie le total, puis paie par carte sur la page sécurisée de Stripe.", "Tes crédits arrivent sur ton solde une fois le paiement confirmé."], links: [go("Choisir un pack", "credits")], next: ["reserver", "credits-pas-recus"] },
  { id: "code-promo", q: "Où entrer un code promo ?", keys: ["code promo", "code promotionnel", "coupon", "code de reduction", "utiliser un code", "code parrain"], text: "Choisis d’abord ton pack de crédits : le champ pour le code apparaît avant le paiement. Le nouveau total s’affiche avant que tu paies.", links: [go("Choisir un pack", "credits")], next: ["acheter-credits"] },
  { id: "expiration", q: "Est-ce que les crédits expirent ?", keys: ["expirer", "credits expirent", "expiration", "perimer", "perdre mes credits", "duree de validite", "valable combien de temps"], mood: "ask", text: "Je n’ai pas de règle officielle à te donner là-dessus, alors je préfère ne rien inventer. Pose la question à l’équipe sur le Discord.", links: [discord], next: ["credits"] },
  { id: "credits-pas-recus", q: "J’ai payé mais je n’ai pas mes crédits", keys: ["credits pas recus", "pas recu mes credits", "pas recu credits", "paye mais rien", "paiement bloque", "paiement refuse", "probleme paiement", "erreur paiement", "debite"], mood: "sad", text: "Aïe. Attends une ou deux minutes, puis recharge la page : les crédits arrivent dès que Stripe confirme le paiement. Toujours rien ? Ouvre un ticket sur le Discord avec l’heure de ton paiement. N’envoie jamais ton numéro de carte.", links: [go("Voir mon historique", "credits"), discord], next: ["humain"] },
  { id: "reserver", q: "Comment réserver une prestation ?", keys: ["reserver", "reservation", "reserver une prestation", "commander", "prendre une prestation", "demander une prestation", "prestation"], text: "Voilà comment ça se passe :", steps: ["Dans Explorer, ouvre une prestation et réserve-la. Tes crédits sont mis de côté.", "Le parrain accepte ou refuse. S’il refuse, tes crédits te reviennent.", "Vous échangez dans Messages pendant qu’il réalise la prestation.", "Quand c’est fini, tu confirmes, et tu peux laisser un avis."], links: [go("Explorer les prestations", "marketplace")], next: ["annuler", "avis", "credits"], mentor: { text: "Quand un membre réserve une de tes prestations :", steps: ["Tu reçois une notification. Ouvre Demandes et accepte, ou refuse en expliquant pourquoi.", "Échange avec le membre dans Messages.", "Une fois la prestation faite, marque-la comme terminée.", "Le membre confirme, et tes gains arrivent dans ton portefeuille."], links: [go("Voir mes demandes", "requests")], next: ["gains", "creer-prestation", "avis"] } },
  { id: "annuler", q: "Comment annuler et récupérer mes crédits ?", keys: ["annuler", "annulation", "rembourser", "remboursement", "recuperer mes credits", "se faire rembourser", "retractation", "demande refusee", "parrain a refuse", "refuse ma demande"], text: "Pour une prestation, il n’y a pas encore de bouton d’annulation. Voilà quoi faire :", steps: ["Le parrain n’a pas encore répondu ? Écris-lui et demande-lui de refuser. Tes crédits te reviennent.", "Il a déjà accepté ? Ouvre un ticket sur le Discord avec le nom de la prestation."], links: [go("Ouvrir mes messages", "messages"), discord, { label: "Droit de rétractation", href: "/juridique/retractation" }], next: ["probleme-prestation", "humain"] },
  { id: "probleme-prestation", q: "Mon parrain ne répond pas", keys: ["parrain ne repond pas", "repond pas", "pas de reponse", "sans reponse", "probleme avec mon parrain", "arnaque", "arnaquer", "litige", "pas satisfait", "mecontent"], mood: "sad", text: "Relance-le d’abord dans Messages : il a peut-être raté la notification. Ne confirme jamais une prestation qui n’est pas faite. Si ça bloque, ouvre un ticket sur le Discord avec le nom de la prestation.", links: [go("Ouvrir mes messages", "messages"), discord], next: ["annuler", "signaler"] },
  { id: "trouver-parrain", q: "Comment trouver un parrain ?", keys: ["trouver un parrain", "trouver parrain", "chercher un parrain", "parrain", "mentor", "accompagnement", "quelqu un pour m aider", "binome"], text: "Ouvre Explorer : tu peux chercher un prénom, une marque ou une spécialité. Lis la présentation, les avis et les prestations, puis envoie ta demande à celui qui te correspond.", links: [go("Voir les parrains", "home"), go("Voir les prestations", "marketplace")], next: ["choisir-parrain", "reserver", "verifie"], mentor: { text: "Les débutants te trouvent dans Explorer, grâce à ta présentation, tes spécialités, tes avis et tes prestations. Plus ton profil est complet, plus on te choisit.", links: [go("Compléter mon profil", "edit", "profile")], next: ["creer-prestation", "verifie", "profil"] } },
  { id: "choisir-parrain", q: "Comment choisir le bon parrain ?", keys: ["choisir un parrain", "bon parrain", "quel parrain", "choisir parrain", "confiance"], text: "Regarde trois choses : ses spécialités (elles collent à ce que tu veux vendre ?), ses avis, et ce qu’il a déjà terminé sur Mentora. Un doute ? Écris-lui avant de réserver. Et méfie-toi de quiconque te promet un revenu.", links: [go("Voir les parrains", "home")], next: ["verifie", "revenus"] },
  { id: "verifie", q: "Ça veut dire quoi, « parrain vérifié » ?", keys: ["verifie", "parrain verifie", "badge", "verification", "se faire verifier", "certifie", "justificatif"], text: "« Vérifié » veut dire que l’équipe Mentora a examiné un dossier et des justificatifs. « Non vérifié » veut dire que l’expérience est seulement déclarée par le membre. Le badge ne garantit pas des résultats.", next: ["choisir-parrain", "devenir-parrain"], mentor: { text: "« Vérifié » veut dire que l’équipe Mentora a examiné ton dossier. Prépare tes justificatifs et masque les coordonnées de tes acheteurs avant de les envoyer. Seules toi et l’équipe pouvez les voir.", links: [go("Ouvrir mon profil", "edit", "profile")], next: ["creer-prestation", "gains"] } },
  { id: "devenir-parrain", q: "Comment devenir parrain ?", keys: ["devenir parrain", "etre parrain", "passer parrain", "devenir mentor", "proposer mes services", "aider des debutants"], text: "Il faut au moins six mois complets d’expérience en achat-revente. À l’inscription, tu choisis « Parrain », tu présentes ton activité, puis tu peux proposer tes prestations.", links: [go("Ouvrir mon profil", "edit", "profile")], next: ["creer-prestation", "gains", "verifie"] },
  { id: "creer-prestation", q: "Comment créer une prestation ?", keys: ["creer une prestation", "ajouter une prestation", "publier une prestation", "proposer une prestation", "fixer mon prix", "mes prestations", "vendre une prestation"], text: "C’est réservé aux parrains :", steps: ["Va dans Profil → Mes prestations, puis « Ajouter ».", "Écris un titre clair, une description, ton prix en crédits, et ajoute une image.", "Active « Visible » : elle apparaît sur ton profil et dans Explorer."], links: [go("Mes prestations", "services")], next: ["gains", "reserver"] },
  { id: "gains", q: "Comment retirer mes gains ?", keys: ["retirer mes gains", "retirer", "retrait", "gains", "virement", "iban", "remuneration", "etre paye", "wallet", "portefeuille", "recevoir mon argent"], text: "Les gains concernent les parrains. Ils arrivent dans Portefeuille quand le membre confirme la prestation, séparés de tes crédits.", steps: ["Enregistre ton IBAN une seule fois.", "Touche « Demander un retrait ».", "L’équipe Mentora fait le virement. Tu suis son état dans l’historique."], links: [go("Ouvrir mes gains", "payouts")], next: ["creer-prestation", "humain"] },
  { id: "avis", q: "Comment laisser un avis ?", keys: ["avis", "laisser un avis", "noter", "note", "etoiles", "commentaire", "donner mon avis"], text: "Quand une aide est terminée, la conversation te propose de mettre des étoiles et d’écrire une ou deux phrases. Un seul avis par aide, et tu ne pourras plus le modifier.", links: [go("Ouvrir mes messages", "messages")], next: ["reserver", "signaler"] },
  { id: "guides", q: "Où sont les guides ?", keys: ["guide", "guides", "ressources", "formation", "cours", "tuto", "apprendre", "ebook"], text: "Il y en a cinq, tous gratuits : se lancer, le matériel, les photos et annonces, où trouver des articles, et comment poster sur plusieurs sites.", links: [go("Ouvrir les guides", "guides")], next: ["se-lancer", "sourcing", "photos"] },
  { id: "se-lancer", q: "Par où commencer en achat-revente ?", keys: ["commencer", "debuter", "se lancer", "debutant", "par ou commencer", "budget", "capital de depart", "demarrer", "sans argent", "achat revente", "resell"], text: "Commence petit. Le premier guide t’explique comment te lancer avec un petit budget, et même sans budget. Ensuite, un parrain peut t’éviter les erreurs classiques.", links: [guide("Lire « Se lancer »", "se-lancer-achat-revente")], next: ["sourcing", "materiel", "trouver-parrain"] },
  { id: "sourcing", q: "Où trouver des articles à revendre ?", keys: ["sourcing", "sourcer", "ou acheter", "trouver des articles", "fournisseur", "grossiste", "friperie", "vide grenier", "trouver des pepites", "ou trouver"], text: "C’est tout le sujet du guide « Comment se sourcer » : les endroits où chercher, et comment choisir ceux qui vont avec ton activité.", links: [guide("Lire « Comment se sourcer »", "comment-se-sourcer")], next: ["photos", "materiel", "authentique"] },
  { id: "photos", q: "Comment faire de bonnes photos ?", keys: ["photo", "photos", "annonce", "annonces", "description", "titre", "zero vue", "pas de vues", "je vends pas", "je ne vends rien", "vendre plus", "mieux vendre", "vendre sur vinted", "vendre"], text: "De belles photos et une annonce claire changent tout. Le guide te montre comment faire, avec des exemples concrets.", links: [guide("Lire « Photos et annonces »", "photos-et-annonces")], next: ["materiel", "trouver-parrain"] },
  { id: "materiel", q: "Quel matériel il me faut ?", keys: ["materiel", "equipement", "imprimante", "emballage", "colis", "expedier", "expedition", "stock", "cintre", "etiqueteuse"], text: "Le guide fait la liste de ce qui sert vraiment pour préparer tes articles, ranger ton stock et envoyer tes ventes.", links: [guide("Lire « Le matériel »", "materiel-indispensable")], next: ["photos", "sourcing"] },
  { id: "poster-partout", q: "Comment vendre ailleurs que sur Vinted ?", keys: ["vendre ailleurs", "poster partout", "publier partout", "plusieurs plateformes", "autres plateformes", "autres sites", "multi plateforme", "klork", "code klork", "crosslisting", "vendre sur leboncoin"], text: "Mets la même pièce sur plusieurs sites : Leboncoin d’abord, puis eBay ou Depop selon l’article. Le guide te dit où poster quoi, et comment le faire en une fois avec Klork, un outil partenaire.", links: [{ label: "Lire « Poste partout »", href: "/?mobile=guides&guide=vendre-ailleurs-que-vinted#workspace" }], next: ["photos", "sourcing"] },
  { id: "vinted", q: "J’ai un souci avec Vinted", keys: ["vinted", "leboncoin", "ebay", "depop", "vestiaire collective", "compte vinted bloque", "vinted a bloque mon compte", "souci avec vinted", "litige vinted"], text: "Mentora n’est pas lié à Vinted : je ne peux rien débloquer là-bas. Passe par leur centre d’aide. Pour apprendre à mieux vendre dessus, un parrain ou le guide des annonces peuvent t’aider.", links: [guide("Lire « Photos et annonces »", "photos-et-annonces"), go("Voir les parrains", "home")], next: ["photos", "trouver-parrain"] },
  { id: "authentique", q: "Comment savoir si un article est authentique ?", keys: ["authentique", "authenticite", "faux", "contrefacon", "legit", "legit check", "vrai ou faux"], text: "Moi, je ne peux pas juger un article. Certains parrains proposent une vérification (« legit-check ») dans Explorer : cherche ce mot. Dans le doute, ne vends pas : revendre une contrefaçon est interdit.", links: [go("Chercher un legit-check", "marketplace")], next: ["trouver-parrain", "sourcing"] },
  { id: "impots", q: "Et les impôts, la micro-entreprise ?", keys: ["impot", "impots", "micro entreprise", "auto entrepreneur", "autoentrepreneur", "urssaf", "siret", "declarer", "declaration", "tva", "legal", "statut", "taxe"], mood: "ask", text: "Là, je préfère ne pas te dire de bêtise : ça dépend de ta situation. Regarde les sites officiels, ils sont gratuits et à jour.", links: [{ label: "autoentrepreneur.urssaf.fr", href: "https://www.autoentrepreneur.urssaf.fr" }, { label: "impots.gouv.fr", href: "https://www.impots.gouv.fr" }], next: ["se-lancer"] },
  { id: "revenus", q: "Combien je peux gagner ?", keys: ["combien je peux gagner", "gagner de l argent", "revenu", "revenus", "devenir riche", "rentable", "benefice", "salaire", "vivre de"], text: "Personne ne peut te le promettre, et moi non plus. Ça dépend de ton temps, de ton budget et de ce que tu vends. Si un membre te garantit un revenu, signale-le.", next: ["se-lancer", "signaler"] },
  { id: "messages", q: "Comment écrire à un membre ?", keys: ["message", "messages", "ecrire", "ecrire a quelqu un", "ecrire a un membre", "envoyer un message", "discuter", "conversation", "messagerie", "contacter un membre", "parler a"], text: "Ouvre la fiche du membre pour lui écrire. Toutes tes conversations, y compris celles de tes prestations, sont dans Messages.", links: [go("Ouvrir mes messages", "messages")], next: ["communaute", "signaler"] },
  { id: "communaute", q: "C’est quoi la communauté ?", keys: ["communaute", "groupe", "salon", "forum", "autres revendeurs", "tchat", "chat"], text: "C’est la discussion de groupe de Mentora. Les débutants parlent entre débutants, les parrains entre parrains. Tu peux mentionner quelqu’un pour le prévenir.", links: [go("Ouvrir la communauté", "community")], next: ["discord", "messages"] },
  { id: "discord", q: "Comment rejoindre et relier Discord ?", keys: ["discord", "relier discord", "connecter discord", "lier mon discord", "serveur", "rejoindre le discord", "compte discord"], text: "Rejoins le serveur avec le bouton juste en dessous. Pour relier ton compte et recevoir tes alertes en message privé, va dans Paramètres → Compte Discord.", links: [discord, settings("Relier mon compte", "discord")], next: ["notifications", "humain"] },
  { id: "notifications", q: "Comment activer les notifications ?", keys: ["notification", "notifications", "alerte", "alertes", "push", "prevenir", "pas prevenu", "recois pas", "e mail", "emails"], text: "Va dans Paramètres → Notifications, active-les, puis envoie-toi un test. Sur iPhone, il faut d’abord installer Mentora sur l’écran d’accueil et l’ouvrir depuis son icône.", links: [settings("Régler mes notifications", "notifications")], next: ["installer", "discord"] },
  { id: "installer", q: "Comment installer l’application ?", keys: ["installer", "application", "appli", "app", "telecharger", "ecran d accueil", "app store", "play store", "iphone", "android"], text: "Mentora s’installe depuis ton navigateur, pas depuis l’App Store.", steps: ["Sur iPhone : ouvre Mentora dans Safari, touche Partager, puis « Sur l’écran d’accueil ».", "Sur Android : ouvre Mentora dans Chrome, puis touche « Installer Mentora »."], links: [{ label: "Voir le tutoriel complet", href: "/?help=installation#help" }], next: ["notifications"] },
  { id: "se-connecter", q: "Comment me connecter sans mot de passe ?", keys: ["sans mot de passe", "code par e mail", "code par mail", "connexion discord", "se connecter avec discord", "me connecter avec discord", "code de connexion", "pas recu le code"], text: "Sur la page de connexion, choisis « Continuer avec Discord » ou « Recevoir un code par e-mail ». Le code reste valable 10 minutes. Si tu ne le vois pas, regarde dans tes indésirables.", links: [settings("Relier mon Discord", "discord")] },
  { id: "mot-de-passe", q: "J’ai oublié mon mot de passe", keys: ["mot de passe", "mdp", "oublie mon mot de passe", "connexion", "me connecter", "connecter", "changer mot de passe", "password"], text: "Demande un lien de réinitialisation par e-mail. Si tu es déjà connecté, tu peux le changer dans Paramètres → Sécurité. Je ne te demanderai jamais ton mot de passe.", links: [{ label: "Réinitialiser mon mot de passe", href: "/mot-de-passe-oublie" }, settings("Ouvrir Sécurité", "security")], next: ["humain"] },
  { id: "profil", q: "Comment modifier mon profil ?", keys: ["profil", "modifier mon profil", "photo de profil", "changer ma photo", "pseudo", "presentation du profil", "bio", "changer mon nom"], text: "Va dans Profil → Gérer mon profil. Tu peux y changer ta photo, ta présentation, tes objectifs et tes disponibilités. Pense à enregistrer.", links: [go("Modifier mon profil", "edit", "profile")], next: ["masquer-profil", "verifie"] },
  { id: "masquer-profil", q: "Comment masquer ou supprimer mon profil ?", keys: ["masquer mon profil", "supprimer mon profil", "supprimer mon compte", "supprimer compte", "fermer mon compte", "desinscrire", "desinscription", "faire une pause", "invisible", "arreter"], text: "Dans Gérer mon profil, tu peux masquer ta fiche (elle disparaît de l’annuaire, et tu la remets quand tu veux) ou la supprimer. Ton compte, lui, reste ouvert. Pour le fermer complètement, écris à l’équipe sur le Discord.", links: [go("Gérer mon profil", "edit", "profile"), discord], next: ["profil"] },
  { id: "signaler", q: "Comment signaler un membre ?", keys: ["signaler", "signalement", "signaler un membre", "insulte", "harcelement", "bloquer", "comportement", "faux profil"], text: "Ouvre la fiche du membre et touche « Signaler ce profil ». L’équipe examine chaque signalement. En cas d’urgence, passe aussi par un ticket sur le Discord.", links: [discord], next: ["humain"] },
  { id: "bug", q: "Le site a un bug", keys: ["bug", "beug", "ca marche pas", "marche pas", "marche plus", "bloque", "plante", "erreur", "page blanche", "probleme", "lent"], mood: "sad", text: "Désolé pour ça. Recharge d’abord la page. Si ça continue, ouvre un ticket sur le Discord : dis ce que tu faisais, sur quel appareil, et ajoute une capture. L’équipe corrige bien plus vite avec une image.", links: [discord], next: ["humain"] },
  { id: "humain", q: "Je veux parler à quelqu’un", keys: ["parler a quelqu un", "humain", "vraie personne", "support", "contacter", "contact", "contacter mentora", "equipe", "ticket", "administrateur", "admin"], text: "Bien sûr. Sur le Discord, ouvre un ticket : c’est une conversation privée entre toi et l’équipe. Je peux aussi t’aider à trouver une page, dis-moi laquelle.", links: [discord], next: ["bug", "credits-pas-recus"] },
  { id: "tutoriel", q: "Je suis perdu, tu me montres ?", keys: ["perdu", "tutoriel", "visite", "refaire le tutoriel", "je comprends rien", "comprends pas", "montre moi", "ou est"], text: "Pas de panique. Le tutoriel te fait le tour de ton espace, bouton par bouton. Tu peux le relancer quand tu veux depuis l’accueil ou la FAQ.", links: [go("Ouvrir la FAQ", "faq"), go("Aller à l’accueil", "home")], next: ["mentora", "humain"] },
  { id: "apparence", q: "Comment passer en mode clair ou sombre ?", keys: ["mode sombre", "mode clair", "theme", "couleur", "apparence", "langue", "anglais", "english", "dark mode"], text: "C’est dans Paramètres → Général : tu y règles le mode sombre, la langue et les animations.", links: [settings("Ouvrir les réglages", "general")], next: ["notifications"] },
  // Bavardage
  { id: "bonjour", q: "Coucou Bino", keys: ["bonjour", "salut", "coucou", "hello", "hey", "bonsoir", "yo", "wesh", "cc", "slt", "bjr", "j ai une question", "question", "aide", "aide moi", "besoin d aide", "tu peux m aider"], mood: "wave", text: "Coucou ! Dis-moi ce que tu cherches, ou choisis une question.", next: ["reserver", "acheter-credits", "guides"] },
  { id: "merci", q: "Merci", keys: ["merci", "thanks", "mrc", "parfait", "super", "genial", "top", "nickel", "cool", "ca marche", "ok"], mood: "wink", text: "Avec plaisir. Je reste dans le coin si tu as besoin." },
  { id: "qui", q: "Tu es qui, toi ?", keys: ["tu es qui", "t es qui", "qui es tu", "ton nom", "tu t appelles", "bino", "mascotte", "tu es quoi", "pourquoi bino"], mood: "cool", text: "Moi, c’est Bino. Comme binôme, et comme les binocles que j’ai sur le nez. Regarde-moi bien : ma moitié claire, c’est le débutant. Ma moitié foncée, c’est le parrain. À deux, on fait le M de Mentora.", next: ["ia", "mentora"] },
  { id: "ia", q: "Tu es une IA ?", keys: ["ia", "intelligence artificielle", "robot", "chatgpt", "bot", "tu es une ia", "claude"], mood: "wink", text: "Non. Mes réponses sont écrites à l’avance par Mentora. Je reconnais ta question et je te donne la bonne. Si je ne sais pas, je te le dis.", next: ["qui", "humain"] },
  { id: "lunettes", q: "Pourquoi tu portes des lunettes ?", keys: ["lunettes", "tes lunettes", "binocles", "pourquoi des lunettes"], mood: "cool", text: "Une paire pour deux : un œil de débutant, un œil de parrain. Sans elles, je ne retrouve même pas une page du site.", next: ["qui"] },
  { id: "amour", q: "Je t’aime bien", keys: ["je t aime", "t es mignon", "trop mignon", "adorable", "bisou", "t es beau", "j adore"], mood: "love", text: "Oh. Tu vas me faire rougir l’étiquette." },
  { id: "blague", q: "Raconte une blague", keys: ["blague", "raconte une blague", "drole", "rigole", "fais moi rire", "ennuie"], mood: "laugh", text: "Un acheteur m’a proposé 2 € pour une veste à 40 €. Je lui ai répondu : « D’accord, tu veux laquelle des deux manches ? »" },
  { id: "rire", q: "Mdr", keys: ["mdr", "lol", "ptdr", "haha", "xd", "hahaha"], mood: "laugh", text: "Content de te faire rire. On s’y remet ?" },
  { id: "insulte", q: "Tu es nul", keys: ["nul", "t es nul", "debile", "idiot", "con", "connard", "ta gueule", "tg", "naze", "inutile", "sert a rien"], mood: "sad", text: "Aïe. Je fais de mon mieux, mais je ne connais pas tout. Explique-moi autrement, ou parle à l’équipe : une vraie personne te répondra.", links: [discord], next: ["humain"] },
];
let all: Entry[] = entries, byId = new Map(all.map((e) => [e.id, e]));
/** Les questions ajoutées par le compte principal : phrase exacte → réponse. */
const exact = new Map<string, string>();
let pinned: string[] = [];
/** Espaces insécables : un « ou un ? ne reste jamais seul sur une ligne. */
const fr = (s: string) => s.replace(/« /g, "«\u00a0").replace(/ ([»?!:;€])/g, "\u00a0$1");
export const question = (id: string) => fr(byId.get(id)?.q ?? "");

/* ---- comprendre la question ---- */
const stop = new Set("a ai as au aux avec ce ces cette dans de des du elle en est et eu il ils je l la le les leur lui ma mais me mes mon ne nous on ou par pas pour qu que qui sa se ses si son sur ta te tes toi ton tu un une vos votre vous y d j m n s t c ca faire fais fait peux peut veux vouloir voudrais aimerais comment quoi quel quelle quand est ce bien plus tout tous sont suis etre avoir moi alors donc svp stp plait".split(" "));
export const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
const stem = (w: string) => (w.length > 4 ? w.replace(/(ements?|ations?|ments?|euses?|eurs?|ees?|ers?|ez|es|s|e)$/, "") || w : w);
const words = (s: string) => normalize(s).split(" ").filter(Boolean);
function near(a: string, b: string) {
  if (a === b) return 1;
  const A = stem(a), B = stem(b);
  if (A === B) return 0.95;
  const min = Math.min(a.length, b.length);
  if (min < 5 || Math.abs(a.length - b.length) > 2) return 0;
  // Mots courts : « perdu » et « Pérou » ne sont pas une faute de frappe.
  if (min === 5 && a.length === b.length && [...a].sort().join() !== [...b].sort().join()) return 0;
  // Une faute de frappe : une lettre changée, ajoutée, oubliée, ou deux lettres inversées.
  let row = Array.from({ length: b.length + 1 }, (_, i) => i), before = row;
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row; row = next;
  }
  const d = row[b.length];
  return d <= 1 ? 0.85 : d === 2 && min >= 8 ? 0.7 : 0;
}
type Key = { id: string; tokens: string[]; all: string[] };
const build = (): Key[] => all.flatMap((e) => [...e.keys, e.q].map((k) => { const all = words(k), kept = all.filter((w) => !stop.has(w)); return { id: e.id, all, tokens: kept.length ? kept : all }; }));
const count = (keys: Key[]) => { const m = new Map<string, Set<string>>(); for (const k of keys) for (const w of k.tokens) { const s = stem(w); if (!m.has(s)) m.set(s, new Set()); m.get(s)!.add(k.id); } return m; };
let index = build(), seen = count(index);
const filled = <T,>(list: T[]) => (list.length ? list : undefined);
/** Une réponse d'origine, avec ce que le compte principal y a réécrit. */
const rewrite = (e: Entry, w?: Edit): Entry => !w ? e : { ...e, q: w.q, keys: [...e.keys, ...w.keys], text: w.text, steps: filled(w.steps), links: filled(w.links), mentor: e.mentor && w.mentor ? { ...e.mentor, text: w.mentor.text, steps: filled(w.mentor.steps), links: filled(w.mentor.links) } : e.mentor };
/** Apprend les questions du compte principal, ses réécritures et celles à taire. À question égale, sa réponse passe avant celle d'origine. */
export function learn(customs: Custom[], edited: Record<string, Edit> = {}, off: string[] = []) {
  all = [...entries.filter((e) => !off.includes(e.id)).map((e) => rewrite(e, edited[e.id])), ...customs.map((c): Entry => ({ id: c.id, q: c.q, keys: c.keys, text: c.text, links: c.link ? [c.link] : undefined }))];
  byId = new Map(all.map((e) => [e.id, e]));
  exact.clear();
  for (const [id, w] of Object.entries(edited)) if (byId.has(id)) for (const k of [w.q, ...w.keys]) if (normalize(k)) exact.set(normalize(k), id);
  for (const c of [...customs].reverse()) for (const k of [c.q, ...c.keys]) if (normalize(k)) exact.set(normalize(k), c.id);
  pinned = customs.filter((c) => c.first).map((c) => c.id);
  index = build(); seen = count(index);
}
const weight = (w: string) => 1 + Math.log(all.length / (seen.get(stem(w))?.size ?? 1));
/** Les sujets qui correspondent à la phrase, du plus au moins probable. */
export function match(input: string): { id: string; score: number }[] {
  const spoken = words(input), said = spoken.filter((w) => !stop.has(w)), pool = said.length ? said : spoken;
  if (!pool.length) return [];
  const total = pool.reduce((sum, w) => sum + (seen.has(stem(w)) ? weight(w) : 2.6), 0);
  const best = new Map<string, number>();
  for (const k of index) {
    let hit = 0, need = 0;
    for (const t of k.tokens) { const w = weight(t); need += w; hit += w * Math.max(0, ...pool.map((p) => near(p, t))); }
    if (!hit) continue;
    const phrase = ` ${spoken.join(" ")} `.includes(` ${k.all.join(" ")} `) ? 1.25 : 1;
    // Il faut couvrir la clé, et aussi une bonne part de ce qui a été dit.
    const score = (hit / need) ** 1.5 * (0.38 + 0.62 * Math.min(1, hit / total)) * phrase * (1 + 0.12 * Math.min(3, k.tokens.length - 1));
    if (score > (best.get(k.id) ?? 0)) best.set(k.id, score);
  }
  return [...best].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
}
const known = (ids: string[]) => ids.filter((id) => byId.has(id));
const clean = (r: Reply): Reply => ({ ...r, next: r.next && known(r.next), text: fr(r.text), steps: r.steps?.map(fr), links: r.links?.map((l) => ({ ...l, label: fr(l.label) })) });
export function answer(id: string, role: Role = "beginner"): Reply {
  const e = byId.get(id)!;
  const { keys: _k, q: _q, mentor, ...rest } = e;
  if (role !== "mentor" || !mentor) return clean(rest);
  // La version parrain remplace tout le contenu : pas d'étapes de débutant sous un texte de parrain.
  return clean({ id: rest.id, next: rest.next, mood: rest.mood, ...mentor, text: mentor.text ?? rest.text });
}
export function ask(input: string, role: Role = "beginner"): Reply {
  const mine = exact.get(normalize(input));
  if (mine) return answer(mine, role);
  const found = match(input), [first, second] = found;
  if (!first || first.score < 0.42)
    return { id: "inconnu", mood: "ask", text: "Je n’ai pas la réponse à ça, et je préfère te le dire plutôt que d’inventer. Essaie avec d’autres mots, ou pose ta question à l’équipe sur le Discord.", links: [discord], next: first && first.score > 0.25 ? found.slice(0, 3).map((f) => f.id) : known(["reserver", "acheter-credits", "humain"]) };
  if (second && first.score < 0.8 && second.score > first.score * 0.93)
    return { id: "precise", mood: "ask", text: fr("Tu parles de quoi, exactement ?"), next: found.slice(0, 3).map((f) => f.id) };
  return answer(first.id, role);
}
/** Premières questions proposées, selon la page où se trouve le membre. */
export const starters = (screen: string, role: Role, signedIn: boolean): string[] => [...pinned, ...known(usual(screen, role, signedIn))].slice(0, 4);
function usual(screen: string, role: Role, signedIn: boolean): string[] {
  if (!signedIn) return ["mentora", "gratuit", "trouver-parrain", "devenir-parrain"];
  const here: Record<string, string[]> = {
    credits: ["credits", "acheter-credits", "annuler", "credits-pas-recus"],
    payouts: ["gains", "creer-prestation", "humain"],
    marketplace: role === "mentor" ? ["creer-prestation", "reserver", "gains"] : ["reserver", "choisir-parrain", "annuler"],
    services: ["creer-prestation", "reserver", "gains"],
    requests: ["reserver", "annuler", "avis"],
    guides: ["se-lancer", "sourcing", "photos", "poster-partout"],
    messages: ["messages", "probleme-prestation", "avis"],
    settings: ["notifications", "discord", "mot-de-passe", "apparence"],
    edit: ["profil", "verifie", "masquer-profil"],
    profile: ["profil", "verifie", "notifications"],
  };
  return here[screen] ?? (role === "mentor" ? ["creer-prestation", "gains", "verifie", "discord"] : ["reserver", "acheter-credits", "trouver-parrain", "guides"]);
}
