import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { ownerPreviewEnabled } from "@/lib/owner-preview";
import { AtelierNav } from "@/app/components/lab/atelier-nav";
import "./atelier.css";
export const metadata: Metadata = { title: "Atelier — Mentora", robots: { index: false, follow: false } };
// Espace d'essai du compte principal : introuvable (404) pour tout le monde.
export default async function Layout({ children }: { children: ReactNode }) {
  if (!(await ownerPreviewEnabled())) notFound();
  return (
    <div className="at">
      <AtelierNav />
      <main id="contenu">{children}</main>
    </div>
  );
}
