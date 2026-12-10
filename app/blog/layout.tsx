import type { ReactNode } from "react";
import { requireBlogViewer } from "@/lib/blog/viewer";
import "./blog.css";
import { HomeChrome } from "./home-chrome";
export const dynamic = "force-dynamic";
// Le blog a la même bannière et le même pied de page que la page d'accueil (sans effet de curseur)
export default async function Layout({ children }: { children: ReactNode }) {
  const viewer = await requireBlogViewer();
  const signedIn = !!viewer.user;
  return (
    <div className="blog-shell blog-home-look">
      <HomeChrome part="top" signedIn={signedIn} />
      {children}
      <HomeChrome part="bottom" signedIn={signedIn} />
    </div>
  );
}
