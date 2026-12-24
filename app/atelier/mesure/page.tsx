import Link from "next/link";
import { funnel } from "@/lib/lab/store";
export default async function Page({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const raw = (await searchParams).jours,
    days = raw === "tout" ? 0 : raw === "90" ? 90 : 30;
  const { steps } = await funnel(days);
  const first = steps[0].n;
  return (
    <div className="at-narrow">
      <h1>Où les inscrits s’arrêtent</h1>
      <p>Comptes créés sur la période, hors administrateurs. Chaque barre compte les personnes ayant fait l’étape au moins une fois.</p>
      <div className="at-switch">{[["30", "30 jours"], ["90", "90 jours"], ["tout", "Depuis le début"]].map(([v, l]) => <Link key={v} href={`?jours=${v}`} aria-current={(days ? String(days) : "tout") === v ? "true" : undefined}>{l}</Link>)}</div>
      <ol className="at-funnel">{steps.map((s) => <li key={s.label}><span>{s.label}</span><i><b style={{ width: `${first ? (s.n / first) * 100 : 0}%` }} /></i><strong>{s.n}{first > 0 && <small> · {Math.round((s.n / first) * 100)} %</small>}</strong></li>)}</ol>
      <p className="at-note">Les étapes ne se suivent pas toujours : un parrain n’achète pas forcément de crédits. Les visiteurs qui repartent sans créer de compte ne sont pas comptés, car il faudrait mesurer tout le monde.</p>
    </div>
  );
}
