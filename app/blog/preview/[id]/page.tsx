import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireBlogViewer } from "@/lib/blog/viewer";
import { getArticle } from "@/lib/blog/store";
import { BlogArticle } from "@/app/components/blog-article";
export const metadata: Metadata = {
  title: "Prévisualisation — Blog Mentora",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const viewer = await requireBlogViewer(),
    id = (await params).id;
  if (!viewer.owner || !z.uuid().safeParse(id).success) notFound();
  let a;
  try {
    a = await getArticle(id);
  } catch {
    notFound();
  }
  if (a.deleted_at) notFound();
  return (
    <main>
      <div className="blog-preview-banner">
        Prévisualisation ·{" "}
        <a href={`/?mobile=admin&adminTab=blog&blogArticle=${id}#moderation`}>
          Revenir à l’éditeur
        </a>
      </div>
      <BlogArticle data={a.draft} date={new Date().toISOString()} preview />
    </main>
  );
}
