import {BlogNewsletter} from "@/app/components/blog-newsletter";
import Link from "next/link";
import { ownerPreviewEnabled } from "@/lib/owner-preview";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { requireBlogViewer } from "@/lib/blog/viewer";
import { blogPublic } from "@/lib/blog/access";
import { publicArticle, publicArticles } from "@/lib/blog/store";
import { BlogArticle } from "@/app/components/blog-article";
import { SITE_ORIGIN } from "@/lib/site";
async function article(slug: string) {
  await requireBlogViewer();
  const result = await publicArticle(slug);
  if (!result) notFound();
  return result;
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { article: a } = await article((await params).slug),
    d = a.published!,
    url = SITE_ORIGIN + "/blog/" + a.published_slug,
    image = d.socialImage || d.cover;
  return {
    title: d.seoTitle || d.title + " — Blog Mentora",
    description: d.seoDescription || d.excerpt,
    alternates: { canonical: url },
    robots: { index: blogPublic(), follow: blogPublic() },
    openGraph: {
      type: "article",
      title: d.seoTitle || d.title,
      description: d.seoDescription || d.excerpt,
      url,
      publishedTime: a.published_at!,
      modifiedTime: a.published_updated_at || a.published_at!,
      authors: [d.author],
      ...(image
        ? { images: [{ url: SITE_ORIGIN + image, alt: d.coverAlt }] }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: d.seoTitle || d.title,
      description: d.seoDescription || d.excerpt,
      ...(image ? { images: [SITE_ORIGIN + image] } : {}),
    },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { article: a, redirect } = await article((await params).slug);
  if (redirect) permanentRedirect("/blog/" + a.published_slug);
  const d = a.published!,
    related = (await publicArticles("", d.category)).articles
      .filter((v) => v.id !== a.id)
      .slice(0, 3),
    json = {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: d.title,
      description: d.seoDescription || d.excerpt,
      datePublished: a.published_at,
      dateModified: a.published_updated_at || a.published_at!,
      author: { "@type": "Person", name: d.author },
      publisher: {
        "@type": "Organization",
        name: "Mentora",
        logo: {
          "@type": "ImageObject",
          url: SITE_ORIGIN + "/icons/icon-192.png",
        },
      },
      mainEntityOfPage: SITE_ORIGIN + "/blog/" + a.published_slug,
      ...(d.cover ? { image: SITE_ORIGIN + d.cover } : {}),
    };
  // En essai (compte principal) : fil d'Ariane complet, présentation de l'auteur, source préférée.
  const lab = await ownerPreviewEnabled();
  const trail = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["Accueil", "/"], ["Blog", "/blog"], [d.title, "/blog/" + a.published_slug]].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE_ORIGIN + path })),
  };
  return (
    <main>
      {lab ? (
        <nav className="blog-breadcrumb lab-trail" aria-label="Fil d’Ariane">
          <Link href="/">Accueil</Link> / <Link href="/blog">Blog</Link> / <span aria-current="page">{d.title}</span>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(trail).replace(/</g, "\\u003c") }} />
        </nav>
      ) : (
      <div className="blog-breadcrumb">
        <Link href="/blog">← Tous les articles</Link>
      </div>
      )}
      {blogPublic() && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(json).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <BlogArticle data={d} date={a.published_at!} updatedDate={a.published_updated_at||undefined} slug={a.published_slug!} />
      {lab && (
        <aside className="lab-author">
          <img src="/icons/icon-192.png" alt="" width={56} height={56} />
          <div>
            <h2>Qui écrit ?</h2>
            <p><b>{d.author || "Mentora"}</b> écrit pour Mentora, le site où des revendeurs expérimentés aident ceux qui débutent. Une erreur dans l’article ? Signale-la depuis le bouton d’aide.</p>
            <a href="https://www.google.com/preferences/source?q=mentora-resell.app" target="_blank" rel="noopener noreferrer">Ajouter Mentora à mes sources préférées sur Google</a>
          </div>
        </aside>
      )}
      <BlogNewsletter/>
      {related.length > 0 && (
        <section className="blog-related">
          <h2>À lire aussi</h2>
          {related.map((r) => (
            <Link key={r.id} href={"/blog/" + r.published_slug}>
              <span>{r.published!.category}</span>
              <strong>{r.published!.title} ↗</strong>
            </Link>
          ))}
        </section>
      )}
    </main>
  );
}
