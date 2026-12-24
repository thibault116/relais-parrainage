import { AtelierHome } from "@/app/components/lab/atelier-home";
import { reviews, stories } from "@/lib/lab/store";
export default async function Page() {
  const [list, before] = await Promise.all([reviews({ limit: 60 }), stories(true)]);
  // Les avis d'essai (écrits à soi-même) ne sont jamais montrés comme de vrais avis.
  const real = list.filter((r) => !Number(r.self_test)).slice(0, 3).map((r) => ({ id: String(r.id), rating: Number(r.rating), body: String(r.body), author: String(r.author), mentor: String(r.mentor) }));
  return <AtelierHome reviews={real} stories={before.map((s) => ({ id: String(s.id), member: String(s.member), before: String(s.before_text), after: String(s.after_text) }))} />;
}
