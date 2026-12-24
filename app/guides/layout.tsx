import type { ReactNode } from "react";
import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import { HomeChrome } from "../blog/home-chrome";
import "./guides.css";
// Extraits publics des guides, avec la même bannière et le même pied de page que l'accueil.
export default async function Layout({ children }: { children: ReactNode }) {
  const signedIn = !!(await getAuth().api.getSession({ headers: await headers() }));
  return (
    <div className="gd-page">
      <HomeChrome part="top" signedIn={signedIn} active={null} />
      <main>{children}</main>
      <HomeChrome part="bottom" signedIn={signedIn} active={null} />
    </div>
  );
}
