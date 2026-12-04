import type { TourStep } from "./member-ui-tour";
// First-visit tutorial, adapted to the role: beginners learn to book with credits,
// parrains also learn where to publish services, what happens on a booking and how to withdraw.
const step = (tab: string, screen: string, target: string, title: string, text: string): TourStep => ({ tab, screen, target, title, text });
export function tourSteps(mentor: boolean): TourStep[] {
  return mentor
    ? [
        step("home", "home", "nav-home", "Bienvenue, parrain", "Ton espace tient en 5 onglets : Accueil, Explorer, Messages, Portefeuille et Profil. On te montre tout, de tes prestations jusqu’au retrait de tes gains."),
        step("home", "home", "home-guides", "Les guides gratuits", "Se lancer, matériel, photos, sourcing : des guides gratuits à partager avec tes débutants."),
        step("explore", "marketplace", "explore-toggle", "Explorer", "Les prestations de tous les parrains et les profils des membres. Recherche et filtre par prix en crédits. Tes prestations publiées apparaissent ici."),
        step("profile", "profile", "profile-services", "Mes prestations", "Dans Profil, rubrique Activité de parrain : c’est ici que tu crées et gères tout ce que tu proposes."),
        step("profile", "services", "services-add", "Ajoute une prestation", "Titre, description, prix en crédits, image. Active « Visible » : elle apparaît sur ton profil et dans Explorer → Prestations."),
        step("profile", "profile", "profile-requests", "Quand on te réserve", "Tu reçois une notification. Dans Demandes, accepte ou refuse. Échange dans Messages, réalise la prestation, puis marque-la terminée : le membre confirme."),
        step("messages", "messages", "nav-messages", "Messages", "Tes conversations avec les membres et le suivi de chaque prestation, étape par étape."),
        step("wallet", "payouts", "wallet-payouts", "Tes gains", "Dès que le membre confirme la prestation, tes gains en euros arrivent dans Portefeuille → Portefeuille. Ils sont séparés de tes crédits."),
        step("wallet", "payouts", "payouts-withdraw", "Retirer tes gains", "Enregistre ton IBAN une seule fois, puis touche « Demander un retrait ». Mentora fait le virement ; tu suis son état dans l’historique."),
        step("wallet", "credits", "header-balance", "Toi aussi, tu peux réserver", "Envie d’un avis ou d’un coup de main d’un autre parrain ? Achète des crédits ici et réserve sa prestation, comme un débutant."),
        step("home", "home", "header-notifications", "Ne rate rien", "Chaque réservation et chaque message te sont signalés ici. Relie Discord dans Paramètres pour les recevoir aussi en message privé."),
        step("profile", "profile", "profile-help", "Tu es prêt", "Relance ce tutoriel quand tu veux depuis Accueil → Tutoriel. FAQ, tutoriels et Discord sont dans Profil → Aide."),
      ]
    : [
        step("home", "home", "nav-home", "Bienvenue sur Mentora", "Ici, des parrains (resellers expérimentés) t’accompagnent. Ton espace tient en 5 onglets : on fait le tour en une minute."),
        step("home", "home", "home-guides", "Commence gratuitement", "Se lancer, matériel, photos, sourcing : les guides sont gratuits. Lis-les à ton rythme."),
        step("explore", "marketplace", "explore-toggle", "Explorer", "Trouve une prestation (accompagnement, legit-check, estimation…) ou découvre les profils des parrains. Recherche et filtre par prix en crédits."),
        step("wallet", "credits", "header-balance", "Les crédits", "C’est la monnaie de Mentora : tu achètes des crédits, puis tu les utilises pour réserver les prestations des parrains. Ton solde est toujours ici."),
        step("wallet", "credits", "wallet-tabs", "Acheter des crédits", "Choisis un pack dans Portefeuille → Crédits. Ton historique d’achats et de réservations y est aussi."),
        step("explore", "marketplace", "explore-toggle", "Réserver une prestation", "Choisis une prestation et réserve-la : tes crédits sont bloqués. Le parrain accepte, réalise la prestation, puis tu confirmes qu’elle est terminée. S’il refuse ou si tu annules avant, tes crédits te reviennent."),
        step("profile", "profile", "profile-requests", "Tes demandes", "Toutes tes réservations et leur état au même endroit : en attente, acceptée, terminée."),
        step("messages", "messages", "nav-messages", "Messages", "Échange avec ton parrain et suis ta prestation étape par étape."),
        step("home", "home", "header-notifications", "Ne rate rien", "Tu es prévenu quand ton parrain répond ou avance. Relie Discord dans Paramètres pour être aussi prévenu en message privé."),
        step("profile", "profile", "profile-help", "Tu es prêt", "Relance ce tutoriel quand tu veux depuis Accueil → Tutoriel. FAQ, tutoriels et Discord sont dans Profil → Aide."),
      ];
}
