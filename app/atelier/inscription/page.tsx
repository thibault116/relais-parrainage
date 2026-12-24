import Link from "next/link";
import { IntakeJourney } from "@/app/components/intake-journey";
export default async function Page({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  if (role !== "beginner" && role !== "mentor")
    return <div className="at-narrow"><h1>Rejouer l’inscription</h1><p>Le vrai parcours, sans rien enregistrer. Invente les réponses et le mot de passe.</p><div className="at-row"><Link href="?role=beginner">En débutant</Link><Link href="?role=mentor">En parrain</Link></div></div>;
  return <IntakeJourney key={role} role={role} registration rehearsal />;
}
