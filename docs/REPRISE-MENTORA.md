# Reprise des sources Mentora — 1er décembre 2026

## Point de départ vérifié

- Dépôt : `thibault116/relais-parrainage`.
- `main` / `origin/main` au début de l’audit : `91a2b3ba6a46756cd1b12aeae793a8db65793e27` (26 novembre 2026).
- Production inspectée : `dpl_uBe6e1EhTRuuW3V5aDkM1LEjsnoA`, source `cli`, métadonnée `mentoraHomeBlog=2026-12-01-final`.
- Les 508 fichiers source métier/configuration présents dans cette production ont été comparés par SHA-1 avec les sources locales : tous identiques. La liste Vercel expose effectivement ces fichiers pour CE déploiement ; cela ne garantit pas la récupération des sources de tout ancien déploiement.
- `.vercelignore` était généré pour l’envoi Vercel. Cette branche en conserve les exclusions protectrices. `.gitignore` et les tests restent aussi versionnés.
- L’arbre local comportait 48 fichiers suivis modifiés et 91 fichiers non suivis, jamais enregistrés dans GitHub. Les envois CLI provenaient d’une copie filtrée du dossier local, sans révision Git associée.
- Aucune perte de source identifiée pour la production inspectée. Les données, articles, comptes, commandes, secrets et réglages Vercel ne font pas partie de cette sauvegarde de code et ne sont pas modifiés.

## Fonctionnalités récupérées depuis les changements non enregistrés

- Blog public intégré à l’accueil, articles, CMS propriétaire, éditeur/blocs, médias, catégories réutilisables, SEO, recherche et newsletter avec confirmation/désinscription.
- Codes promo et affiliation en bêta privée : réduction Stripe, commissions, remboursements, validation/paiement manuel, propre code et achat d’essai privé du propriétaire.
- Interface membre privée, cinq onglets, aperçu des rôles et tutoriel, avec retour à l’interface historique.
- Packs Black Friday avec crédits bonus et échéance fixe, compteur, bannière de liaison Discord et ajustements mobiles.
- Attribution manuelle de crédits et notifications associées.
- Ajustements Wallet/ambassadeurs et annonces Discord avec emoji et rôle de notification volontaire.

L’inventaire détaillé et les empreintes des fichiers sont conservés dans le dossier local d’audit, hors du dépôt public.

## Branches et déploiement

- `backup/mentora-production-2026-12-01` : sources récupérées + ce document + exclusions de déploiement.
- `claude/refonte-progressive` : même base vérifiée, réservée à l’intégration visuelle future.
- `codex/continuation-2026-12-01` : même base, pour les prochaines corrections Codex.
- `main` n’est ni fusionnée ni remplacée par cet audit. Ne pas repartir de `main` tant que la PR de synchronisation n’a pas été revue et approuvée.
- `vercel.json` désactive les déploiements Git pour `backup/*`, `claude/*` et `codex/*` seulement. Cela ne modifie pas le déploiement déjà en production. Conserver cette protection pendant la préparation.
- ATTENTION : le Build Command du projet Vercel exécute actuellement `scripts/migrate.ts` avant `next build`. Ne pas lancer un aperçu avec des variables de production. Ne jamais utiliser un déploiement comme simple test de compilation.

## Consignes à transmettre à Claude

1. Récupérer les branches distantes, puis créer une copie de travail propre sur `origin/claude/refonte-progressive`. Ne pas copier un ancien projet complet au-dessus de cette base.
2. Garder le prototype de démonstration isolé. Aucun fichier de cette refonte n’a été importé pendant cet audit.
3. Migrer une vue ou un composant visuel à la fois, dans un répertoire distinct. Les composants reçoivent les données et actions réelles via des propriétés/adaptateurs.
4. Ne pas remplacer `lib/auth.ts`, `lib/db.ts`, les routes API, `lib/monetization`, `lib/promotions`, `lib/blog`, les permissions, les messages ou les transactions par les simulations du prototype.
5. Réutiliser la porte d’accès serveur existante `memberUIActor` (`lib/member-ui/store.ts`), l’API `/api/member-ui` et les préférences persistantes. L’accès exige le propriétaire principal épinglé, son rôle et le feature flag. Un simple bouton masqué ne suffit pas.
6. Préserver la vue historique et l’interrupteur de retour. L’aperçu Débutant/Parrain ne doit jamais changer le véritable rôle, les droits ou les données financières.
7. Conserver les vraies données dans l’application ; les jeux de démonstration restent exclusivement dans les tests/prototype isolé.

## Routine commune pour éviter une nouvelle divergence

1. Un outil = une branche et un worktree distincts (`codex/...`, `claude/...`). Faire `git fetch` avant de travailler ; examiner les différences au lieu de réinitialiser ou écraser une copie.
2. Enregistrer et pousser les petits changements vérifiés. Ne jamais pousser `.env*`, `.data`, `.vercel`, secrets, exports de base ou sources lisibles des guides. Le modèle `.env.example` préexistant est conservé sans modification.
3. Faire une PR vers la branche de synchronisation ou la branche d’intégration convenue ; revue puis accord explicite avant fusion dans `main`. Aucun force-push.
4. Tester avec des variables de test et des bases jetables, sans achat, virement, mail ou annonce réels. Compiler directement avec `node node_modules/next/dist/bin/next build` ; `pnpm build` exécute une migration et n’est pas une simple compilation.
5. Après accord, déployer uniquement un commit propre déjà présent sur GitHub ; vérifier le SHA avant publication. Ne plus publier une copie contenant des changements non enregistrés. Pour la production, obtenir l’accord du propriétaire et consigner le SHA + identifiant Vercel.
6. Les sauvegardes et cette refonte ne sont pas des mises à jour membres : aucune annonce Discord automatique pendant leur préparation.

## Vérifications de cette sauvegarde

Six suites isolées réussies : blog/CMS, codes promo et remboursements Stripe simulés, accès de l’interface privée, packs Black Friday, prestations/crédits et crédits attribués manuellement. Compilation Next.js de production réussie sans variables de production ni exécution des scripts de migration. La validation locale a utilisé une seule tâche de génération pour SQLite et une racine de résolution adaptée aux dépendances locales ; ces deux adaptations temporaires ont été retirées avant le commit. Les données de test restent hors Git.
