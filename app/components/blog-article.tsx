import {BlogReaderTools} from './blog-reader-tools';
import {BlogBlock} from './blog-block';
import {SITE_ORIGIN} from '@/lib/site';
import {memberGuides} from '@/lib/guides-catalog';
import { BlogContent, articleHeadings } from "./blog-content";
import { readingMinutes, type ArticleData } from "@/lib/blog/schema";
export function BlogArticle({
  data,
  date,
  preview = false,updatedDate,slug,
}: {
  data: ArticleData;
  date: string;
  preview?: boolean;updatedDate?:string;slug?:string;
}) {
  const toc = articleHeadings(data.content);
  const used=new Set<string>();const walk=(n:any)=>{if(n.type==='mentoraBlock'&&n.attrs?.data?.kind==='guide')used.add(n.attrs.data.slug);n.content?.forEach(walk);};walk(data.content);
  const guideSlug=({Débuter:'se-lancer-achat-revente',Sourcing:'comment-se-sourcer',Vinted:'photos-et-annonces',Outils:'materiel-indispensable',Achat:'comment-se-sourcer',Revente:'photos-et-annonces'} as Record<string,string>)[data.category];
  const guide=memberGuides.find(g=>g.slug===guideSlug&&!used.has(g.slug));
  return (
    <article className="blog-article">
      <header className="blog-article-heading">
        <div className="blog-meta">
          <span>{(data.categories||[data.category]).join(" · ")}</span>
          {!preview && (
            <time dateTime={date}>
              {new Date(date).toLocaleDateString("fr-FR", {
                dateStyle: "long",
                timeZone: "Europe/Paris",
              })}
            </time>
          )}
          <span>{readingMinutes(data.content)} min de lecture</span>
        </div>
        <h1>{data.title || "Ton prochain article"}</h1>
        <p className="blog-intro">{data.excerpt}</p>
        <p className="blog-author">Par {data.author || "Mentora"}{!preview&&updatedDate&&updatedDate!==date&&<> · Mis à jour le <time dateTime={updatedDate}>{new Date(updatedDate).toLocaleDateString('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'})}</time></>}</p>
        {!preview&&slug&&<BlogReaderTools title={data.title} url={SITE_ORIGIN+'/blog/'+slug}/>}
      </header>
      {data.cover && (
        <img
          className="blog-article-cover"
          src={data.cover}
          alt={data.coverAlt}
          fetchPriority="high"
        />
      )}
      {toc.length >= 2 && (
        <details className="blog-toc" open>
          <summary>Dans cet article</summary>
          <nav aria-label="Sommaire">
            {toc.map((h) => (
              <a
                className={h.level === 3 ? "sub" : ""}
                key={h.id}
                href={"#" + h.id}
              >
                {h.text}
              </a>
            ))}
          </nav>
        </details>
      )}
      <BlogContent content={data.content} />
      {guide&&<BlogBlock data={{kind:"guide",slug:guide.slug}}/>}
      <aside className="blog-article-cta">
        <strong>Avance avec la communauté Mentora.</strong>
        <p>Retrouve les conseils et les prestations des parrains.</p>
        <a href="/?mobile=marketplace#workspace">Découvrir les prestations ↗</a>
      </aside>
    </article>
  );
}
