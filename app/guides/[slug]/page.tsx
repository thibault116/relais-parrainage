import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, LockOpen } from "lucide-react";
import { GuideCover, GuidePiece } from "@/app/components/guide-pieces";
import { getAuth } from "@/lib/auth";
import { memberGuides } from "@/lib/guides-catalog";
// Phrases tirées des guides. `rest` : ce que le lecteur trouvera dans la version complète.
const extracts: Record<string, { line: string; try: string; rest: string[]; more: string }> = {
  "se-lancer-achat-revente": { line: "Vends d’abord ce que tu as, puis réinvestis progressivement. Acheter en gros viendra plus tard.", try: "Tu pars avec quoi ?", rest: ["Pourquoi acheter à l’unité au début", "Proposer un partage à ton entourage", "Quand passer à un fournisseur"], more: "Lire le guide pour débuter" },
  "materiel-indispensable": { line: "La plupart de ce matériel se trouve en grande surface, pour pas cher.", try: "Les six premiers objets à avoir", rest: ["Ranger et numéroter ton stock", "Imprimer tes bordereaux sans encre", "Enlever les bouloches sans abîmer la maille", "Le lien vers chaque produit"], more: "Voir toute la liste" },
  "photos-et-annonces": { line: "La première photo décide si l’acheteur clique sur ton annonce ou s’il passe à la suivante.", try: "Le même type de jean, deux photos", rest: ["Le même exemple avec un haut", "Les huit photos à faire", "Écrire un titre avec les bons mots", "La description qui va à l’essentiel"], more: "Lire le guide des annonces" },
  "comment-se-sourcer": { line: "Un bot n’achète pas les bonnes pièces à ta place.", try: "Quatre endroits où acheter", rest: ["Ce qu’il faut vérifier avant de payer un grossiste", "Pourquoi ne pas tout miser sur un fournisseur", "Un exemple chiffré"], more: "Lire le guide du sourcing" },
};
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = memberGuides.find((g) => g.slug === slug);
  return guide ? { title: `${guide.title} : extrait du guide gratuit | Mentora`, description: guide.description, alternates: { canonical: `/guides/${slug}` } } : {};
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = memberGuides.find((g) => g.slug === slug),
    extract = extracts[slug];
  if (!guide || !extract) notFound();
  const signedIn = !!(await getAuth().api.getSession({ headers: await headers() }));
  const others = memberGuides.filter((g) => g.slug !== slug);
  return (
    <article className="gd">
      <nav className="gd-trail" aria-label="Fil d’Ariane"><Link href="/guides">Guides</Link> / <span aria-current="page">{guide.title}</span></nav>
      <header className="gd-head"><div><h1>{guide.title}</h1><p className="gd-lead">{guide.description}</p></div><GuideCover slug={slug} /></header>
      <section className="gd-try"><h2>{extract.try}</h2><GuidePiece slug={slug} /></section>
      <blockquote className="gd-line">{extract.line}</blockquote>
      <section className="gd-rest">
        <div><h2>La suite est gratuite</h2><p>{signedIn ? "Tu as déjà ton compte : le guide complet t’attend." : "Crée ton compte pour lire le guide en entier. Pas de carte bancaire, pas d’abonnement."}</p><a className="gd-cta" href={signedIn ? `/?mobile=guides&guide=${slug}#workspace` : "/inscription"}><LockOpen size={19} /> {extract.more}</a></div>
        <ul>{extract.rest.map((t) => <li key={t}><Check size={20} />{t}</li>)}</ul>
      </section>
      <section><h2>Les autres guides</h2><div className="gd-shelf gd-small">{others.map((g) => <Link key={g.slug} href={`/guides/${g.slug}`} className="gd-card"><GuideCover slug={g.slug} /><b>{g.title}</b></Link>)}</div></section>
    </article>
  );
}
