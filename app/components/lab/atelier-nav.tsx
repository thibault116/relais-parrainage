"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const links = [["/atelier", "À vérifier"], ["/atelier/avis", "Essai d’avis"], ["/atelier/guides", "Guides"], ["/atelier/securite", "Sécurité"], ["/atelier/mesure", "Mesure"]];
export function AtelierNav() {
  const path = usePathname();
  return (
    <nav className="at-nav" aria-label="Atelier">
      <a href="/" aria-label="Retour à Mentora"><img src="/accueil/logo.png" alt="" /></a>
      <div>{links.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>)}</div>
    </nav>
  );
}
