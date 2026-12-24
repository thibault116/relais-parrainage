import type { Metadata } from "next";
import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import { RecapView } from "../components/recap-view";
import "./bilan.css";
export const metadata: Metadata = { title: "Mon bilan | Mentora", robots: { index: false, follow: false } };
export default async function Page() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return (
    <main className="recap-page">
      <a className="recap-back" href={session ? "/?mobile=profile#profile" : "/"}><img src="/accueil/logo.png" alt="" /> {session ? "Mon profil" : "Accueil"}</a>
      {session ? <RecapView /> : <div className="recap"><h1>Ton bilan t’attend</h1><p>Connecte-toi pour voir tes messages, tes aides et tes jours actifs, mois par mois.</p><a className="recap-share" href="/?connexion=1">Me connecter</a></div>}
    </main>
  );
}
