import { guideDocument } from "../guides";
const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "’").replace(/&quot;/g, "\"").replace(/&(?:lt|gt);/g, "").replace(/\s+/g, " ").trim();
/** Extrait public d'un guide : le début et le sommaire. Le reste demande un compte. */
export async function guideExtract(slug: string) {
  const guide = await guideDocument(slug);
  if (!guide) return null;
  const body = guide.html.replace(/<(style|head|svg)\b[\s\S]*?<\/\1>/gi, " ");
  const headings = [...new Set([...body.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => plain(m[1])).filter((t) => t.length > 3 && t.length < 110))];
  const all = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => plain(m[1])).filter((t) => t.length > 60);
  const total = all.reduce((n, t) => n + t.length, 0),
    text: string[] = [];
  // Au plus un cinquième du guide, et jamais plus de 1 500 caractères.
  let left = Math.min(1500, total / 5);
  for (const t of all) {
    if (t.length > left) break;
    text.push(t);
    left -= t.length;
  }
  return { title: guide.title, text, headings: headings.filter((h) => h !== guide.title).slice(0, 12) };
}
