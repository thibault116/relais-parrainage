"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const links = [["/atelier", "Vérifier"], ["/atelier/accueil", "Accueil"], ["/atelier/connexion", "Connexion"], ["/atelier/inscription", "Inscription"], ["/atelier/guides", "Guides"], ["/atelier/bilan", "Bilan"], ["/atelier/mesure", "Mesure"], ["/atelier/temoignages", "Avant/après"], ["/atelier/securite", "Sécurité"], ["/atelier/contenus", "Textes"]];
export function AtelierNav() {
  const path = usePathname();
  return (
    <nav className="at-nav" aria-label="Atelier">
      <a href="/" aria-label="Retour à Mentora"><img src="/accueil/logo.png" alt="" /></a>
      <div>{links.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>)}</div>
    </nav>
  );
}
export function RealSite() {
  return <p className="at-real"><b>Le seul vrai site : www.mentora-resell.app</b> Mentora ne te demande jamais ton mot de passe, un code ou un paiement par message.</p>;
}
