import Link from "next/link";
import { GuideCover } from "@/app/components/lab/guide-pieces";
import { memberGuides } from "@/lib/guides-catalog";
export default function Page() {
  return (
    <div className="gd">
      <h1>Apprends à revendre, gratuitement</h1>
      <p className="gd-lead">Quatre guides pour bien commencer. Lis un morceau de chacun avant de créer ton compte.</p>
      <div className="gd-shelf">{memberGuides.map((g) => <Link key={g.slug} href={`/atelier/guides/${g.slug}`} className="gd-card"><GuideCover slug={g.slug} /><b>{g.title}</b><span>{g.description}</span></Link>)}</div>
    </div>
  );
}
