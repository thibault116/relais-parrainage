import Link from "next/link";
import { notFound } from "next/navigation";
import { memberGuides } from "@/lib/guides-catalog";
import { guideExtract } from "@/lib/lab/guides";
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = memberGuides.find((g) => g.slug === slug);
  if (!item) notFound();
  const extract = await guideExtract(slug).catch(() => null);
  return (
    <article className="at-narrow at-guide">
      <nav aria-label="Fil d’Ariane"><Link href="/atelier/guides">Guides</Link> / {item.title}</nav>
      <h1>{item.title}</h1>
      <p className="at-lead">{item.description}</p>
      {!extract ? <p role="status">Le contenu des guides n’est lisible que sur le vrai site.</p> : <>
        {extract.text.map((t, i) => <p key={i}>{t}</p>)}
        {extract.headings.length > 0 && <><h2>Dans la suite du guide</h2><ul>{extract.headings.map((h) => <li key={h}>{h}</li>)}</ul></>}
      </>}
      <a className="at-cta" href={`/?mobile=guides&guide=${slug}#workspace`}>Lire la suite avec un compte gratuit</a>
    </article>
  );
}
