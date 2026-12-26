/** Guides en préparation : visibles seulement par le compte principal. Ils ne passent pas par guides-catalog, qui alimente aussi le site public, le blog et Discord.
 *  Fonctions, offres et étapes relevées sur klork.app le 26/12/2026. */
const html = `
<p class="lede">Si tes articles sont seulement sur Vinted, tu passes à côté de tous ceux qui cherchent ailleurs. Même pièce, mêmes photos : mets-la partout et va chercher des ventes en plus.</p>
<h2>Pourquoi poster partout</h2>
<p>Ton article est déjà acheté, lavé et photographié. Le plus dur est fait. Si tu le laisses sur un seul site, tu te prives d’acheteurs pour rien.</p>
<p>Beaucoup de gens cherchent sur Leboncoin ou eBay sans jamais ouvrir Vinted. Une pièce qui dort chez toi depuis deux mois peut plaire là-bas dès la première semaine. Et si Vinted ralentit, tu continues à vendre ailleurs.</p>
<div class="strip">Une vente par-ci, deux ventes par-là : sur un mois, les autres plateformes peuvent ajouter une vraie part à ton chiffre d’affaires, avec le stock que tu as déjà.</div>
<h2>Où poster, dans quel ordre</h2>
<ol class="ga-steps">
<li><h3>Vinted</h3><p>Ça reste le numéro 1 pour les vêtements. Garde-le comme base, avec tout ton dressing dessus.</p></li>
<li><h3>Leboncoin</h3><p>Très bien, juste derrière Vinted. C’est le premier site à ajouter, surtout pour les manteaux, les chaussures, les lots et la remise en main propre.</p></li>
<li><h3>eBay</h3><p>Quand ta pièce a un nom précis : un modèle de baskets, un maillot, une référence. Tu touches aussi des acheteurs à l’étranger.</p></li>
<li><h3>Depop</h3><p>Pour le vintage, le workwear, le streetwear et le Y2K. Une belle photo y fait la différence.</p></li>
<li><h3>Vestiaire Collective</h3><p>Pour tes pièces de luxe et de créateurs. Les frais sont plus élevés, alors monte ton prix.</p></li>
</ol>
<p>Beebs, Whatnot et Grailed viennent en plus. Si ta pièce y a sa place, mets-la.</p>
<h2>Avec Klork*, tu postes partout en un clic</h2>
<p>À la main, 50 annonces sur 5 sites, ça fait 250 annonces à remplir. Et dès qu’une pièce part, il faut penser à la retirer partout. Beaucoup de vendeurs laissent tomber à ce moment-là.</p>
<p>Klork, partenaire de Mentora, le fait à ta place. On l’utilise nous-mêmes depuis environ six mois. Il copie ton dressing avec les photos, les titres, les descriptions et les prix. Tu coches les sites, tu cliques sur Publier, et il remplit les annonces.</p>
<p>Quand une pièce est vendue, il la retire des autres sites. Selon ton offre, tu retrouves aussi tes messages, tes ventes et tes marges au même endroit.</p>
<h2>Comment ça se passe ?</h2>
<ol class="ga-steps">
<li><h3>Tu crées ton compte Klork</h3><p>L’offre gratuite te laisse publier 10 annonces par mois. De quoi voir si ça te plaît.</p></li>
<li><h3>Tu installes l’extension</h3><p>Sur ton ordinateur, dans Chrome. C’est elle qui remplit les annonces.</p></li>
<li><h3>Tu sauvegardes ton dressing Vinted</h3><p>Ouvre ton profil Vinted et clique sur la bulle Klork : tes annonces arrivent dans l’outil.</p></li>
<li><h3>Tu te connectes à tes autres sites</h3><p>Commence par Leboncoin, puis ajoute eBay et Depop. Tu ne donnes aucun mot de passe à Klork.</p></li>
<li><h3>Tu publies</h3><p>Choisis tes annonces, coche les sites, confirme. Commence par tes plus belles pièces.</p></li>
</ol>
<div class="ga-code"><p>Ton code Mentora, pour 10 % de réduction à vie sur ton abonnement si tu es nouveau sur Klork :</p><strong>MENTORK10</strong><button type="button" data-copy="MENTORK10">Copier le code</button><a href="https://klork.app/r/mentork10">Ouvrir Klork</a></div>
<p>Pour mettre tout ton dressing partout, il te faudra un abonnement. Le premier est à 15 € par mois, sans engagement, pour 200 annonces par mois.</p>
<h2>Avant de publier</h2>
<p>Poste tout, pas seulement tes invendus : tu ne sais jamais où une pièce va partir. Pense à ajouter les frais à ton prix sur Depop et Vestiaire Collective, qui prennent une commission sur ta vente. Et réponds vite partout, un acheteur Leboncoin n’attend pas plus qu’un acheteur Vinted.</p>
<p class="ga-foot">* Klork est un outil externe, pas un service de Mentora. Certaines plateformes, dont Vinted, n’autorisent pas les logiciels externes sans leur accord et peuvent limiter ou bloquer un compte. Tu l’utilises sous ta responsabilité.</p>
`;
export const privateGuides = [
  { slug: "vendre-ailleurs-que-vinted", number: "05", title: "Poste partout, pas que sur Vinted", description: "Mettre tes annonces sur toutes les plateformes en un clic et aller chercher des ventes en plus.", html },
];
