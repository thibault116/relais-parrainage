import { CopyBlock } from "@/app/components/lab/copy-block";
import { study } from "@/lib/lab/store";
export default async function Page() {
  const s = await study();
  const figures = [
    `${s.mentors} parrain${s.mentors > 1 ? "s" : ""} visible${s.mentors > 1 ? "s" : ""} et ${s.services} prestation${s.services > 1 ? "s" : ""} publiée${s.services > 1 ? "s" : ""}`,
    s.median ? `Prix médian d’une aide payante : ${s.median.toLocaleString("fr-FR")} crédits (de ${s.low.toLocaleString("fr-FR")} à ${s.high.toLocaleString("fr-FR")})` : "",
    `${s.free} prestation${s.free > 1 ? "s" : ""} gratuite${s.free > 1 ? "s" : ""}`,
    s.specialties.length ? `Spécialités les plus proposées : ${s.specialties.map(([n]) => n).join(", ")}` : "",
  ].filter(Boolean).join("\n");
  const small = s.mentors < 30;
  return (
    <div className="at-narrow">
      <h1>Textes prêts à relire</h1>
      <p>Rien n’est publié. Relis, change ce qui ne te ressemble pas, puis poste-les toi-même.</p>

      <h2>Test des 5 débutants</h2>
      <p>À faire avec 5 personnes qui revendent un peu et ne connaissent pas Mentora. 15 minutes chacune, une à la fois, sans aider.</p>
      <CopyBlock title="Déroulé et questions" text={"1. Ouvre la page d’accueil. Au bout de 10 secondes, cache l’écran : « À quoi sert ce site ? »\n2. « Trouve quelqu’un qui peut t’aider à vendre. » Regarde en silence, note chaque hésitation.\n3. « Combien ça coûterait ? »\n4. « Crée un compte. » Note l’endroit où la personne soupire ou s’arrête.\n5. Fais la même chose sur le site d’un concurrent, puis demande : « Lequel choisirais-tu ? Pourquoi ? »\n\nÀ noter pour chacun : temps pour trouver un parrain, premier blocage, phrase exacte.\nRègle : si 2 personnes sur 5 butent au même endroit, c’est la prochaine chose à corriger."} />

      <h2>Search Console</h2>
      <p>Il me faut tes données pour choisir les bons articles. En attendant, voici comment les sortir, et des questions à vérifier, pas des certitudes.</p>
      <CopyBlock title="Filtre des questions longues" text={"^(comment|pourquoi|combien|quel|quelle|est-ce|faut-il|peut-on|où|quand)\\b.{15,}"} note="Search Console → Performances → + Ajouter un filtre → Requête → Personnalisé (expression régulière). Trie ensuite par impressions." />
      <CopyBlock title="Articles à envisager si la question apparaît" text={"Pourquoi mes articles ne se vendent pas sur Vinted ?\nCombien faut-il pour commencer l’achat-revente ?\nComment fixer un prix de vente sans perdre d’argent ?\nQue vérifier avant d’acheter en brocante pour revendre ?\nComment répondre à une offre trop basse ?\nFaut-il déclarer ses ventes d’occasion ?"} />

      <h2>Fiche Google</h2>
      <p>Une fiche d’établissement demande de recevoir ou rencontrer des clients en personne. Mentora est en ligne : n’en crée pas, elle risque d’être suspendue.</p>

      <h2>LinkedIn</h2>
      <CopyBlock title="Post 1 : pourquoi Mentora" text={"Quand on débute l’achat-revente, on trouve mille vidéos et personne pour regarder ses propres annonces.\n\nC’est pour ça que j’ai créé Mentora : on choisit une personne qui revend déjà, on voit son prix, on lui montre ses annonces.\n\nPas de promesse de revenus. Juste quelqu’un qui répond à ta question.\n\nCeux qui revendent : quel conseil auriez-vous aimé avoir le premier mois ?"} />
      <CopyBlock title="Post 2 : une erreur utile" text={"Un article acheté 8 € et vendu 12 €, ça ressemble à 4 € gagnés.\n\nEnlève l’emballage, le trajet et la baisse de prix acceptée en message. Il reste parfois 1 €.\n\nAvant d’acheter, je note trois chiffres : achat, vente probable, frais. Si le reste ne supporte pas une offre à -20 %, je repose l’article."} />

      <h2>Étude avec tes chiffres</h2>
      <CopyBlock title="Chiffres du jour, sans aucun nom" text={figures} note={small ? "Attention : moins de 30 parrains. Ces chiffres décrivent Mentora, pas le marché. Dis-le clairement si tu les publies." : undefined} />
      <CopyBlock title="Réponse à un journaliste" text={`Bonjour,\n\nJe suis le créateur de Mentora, un site où des revendeurs expérimentés aident des débutants.\n\nCe que j’observe chez nous aujourd’hui :\n${figures}\n\nCes chiffres viennent uniquement de Mentora et ne représentent pas tout le marché. Je peux vous détailler la méthode ou vous mettre en relation avec un membre volontaire.\n\nBonne journée,`} note="Ajoute ta signature. Ne donne jamais le nom d’un membre sans son accord." />

      <h2>Reddit</h2>
      <p>Lis d’abord les règles du groupe : beaucoup interdisent les liens. Réponds vraiment à la question, puis dis qui tu es.</p>
      <CopyBlock title="« Mes articles ne se vendent pas »" text={"Trois choses à regarder dans l’ordre :\n\n1. La première photo : l’article entier, à la lumière du jour, sur un fond simple.\n2. Le prix : compare avec des articles vendus, pas avec ceux encore en ligne.\n3. Le titre : marque, type, taille, couleur. Les gens cherchent ces mots-là.\n\nSi tu veux, colle une annonce ici et je te dis ce que je changerais.\n\n(Transparence : j’ai créé Mentora, un site d’entraide pour revendeurs. Tu n’en as pas besoin pour appliquer ça.)"} />
      <CopyBlock title="« Combien pour débuter ? »" text={"Tu peux commencer à zéro en vendant ce que tu as déjà. C’est même mieux : tu apprends les photos, les messages et les envois sans risquer d’argent.\n\nEnsuite, garde un petit budget que tu acceptes de perdre et n’achète que si tu connais déjà le prix de revente.\n\n(Transparence : je suis le créateur de Mentora, un site qui met en relation débutants et revendeurs.)"} />
    </div>
  );
}
