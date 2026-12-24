import Link from "next/link";
import { memberGuides } from "@/lib/guides-catalog";
export default function Page() {
  return <div className="at-narrow"><h1>Guides lisibles par Google</h1><p>Aujourd’hui, les guides demandent un compte : Google n’en voit rien. Ici, chacun montre son début et son sommaire. Ces pages restent invisibles tant que tu ne les ouvres pas à tous.</p><ol className="at-list">{memberGuides.map((g) => <li key={g.slug}><Link href={`/atelier/guides/${g.slug}`}><b>{g.title}</b><span>{g.description}</span></Link></li>)}</ol></div>;
}
