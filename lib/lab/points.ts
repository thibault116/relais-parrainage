// Liste de vérification de l'atelier (compte administrateur principal uniquement).
// Les numéros d'origine sont gardés : les coches déjà posées restent justes.
export type Point = { n: number; title: string; why: string; steps: string; phone?: string; pc?: string; expect: string; href: string; paused?: boolean };
export const points: Point[] = [
  { n: 23, title: "Questions tapées sur Google", href: "https://search.google.com/search-console", paused: true, why: "Search Console est l’outil gratuit de Google qui montre ce que les gens ont tapé avant d’arriver chez toi. On pourrait en tirer des idées d’articles.", steps: "Mis de côté pour le moment, comme tu l’as demandé.", expect: "Rien à vérifier. Dis-moi quand tu veux t’y mettre, je le ferai avec toi." },
];
