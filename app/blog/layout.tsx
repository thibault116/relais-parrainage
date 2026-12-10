import Link from "next/link";
import type { ReactNode } from "react";
import { requireBlogViewer } from "@/lib/blog/viewer";
import "./blog.css";
import { HomeChrome } from "./home-chrome";
export const dynamic = "force-dynamic";
export default async function Layout({ children }: { children: ReactNode }) {
  const viewer = await requireBlogViewer();
  const owner = viewer.owner || viewer.user?.email?.toLowerCase() === "thibault.cordiez@hotmail.com";
  // compte propriétaire : le blog a la même bannière et le même pied de page que la nouvelle accueil
  if (owner)
    return (
      <div className="blog-shell blog-home-look">
        <HomeChrome part="top" />
        {children}
        <HomeChrome part="bottom" />
      </div>
    );
  return (
    <div className="blog-shell">
      <header className="blog-nav">
        <Link className="blog-brand" href={owner ? "/?accueil-demo=1" : "/"}>
          <img src="/icons/icon-192.png" width={34} height={34} alt="" />
          Mentora<span>.</span>
        </Link>
        <nav aria-label="Navigation du blog">
          <Link href={owner ? "/blog" : "/#blog"}>Blog</Link>
          {owner && (
            <Link href="/?mobile=admin&adminTab=blog#moderation">
              Gérer le blog
            </Link>
          )}
          <Link href="/?mobile=discover#directory">Mentora ↗</Link>
        </nav>
      </header>
      {children}
      <footer className="blog-footer">
        <strong>Mentora.</strong>
        <p>Des ressources pour apprendre. Une communauté pour avancer.</p>
        <Link href={owner ? "/?accueil-demo=1" : "/"}>Retour à Mentora</Link>
      </footer>
    </div>
  );
}
