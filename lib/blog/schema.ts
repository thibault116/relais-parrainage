import {blockSchema} from "./blocks";
import { z } from "zod";
export const categories = ["Débuter", "Vinted", "Outils", "Achat", "Revente"] as const;
export const categoryName=z.string().trim().min(1,'Saisis une catégorie.').max(60,'60 caractères maximum.').refine(v=>!/[\u0000-\u001f\u007f]/.test(v),'Catégorie invalide.');
export type RichNode = {
  type: string;
  text?: string;
  attrs?: Record<string, any>;
  marks?: { type: string; attrs?: Record<string, any> }[];
  content?: RichNode[];
};
const imagePath = /^\/api\/blog\/images\/[0-9a-f-]{36}$/;
export function safeLink(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length > 2000 ||
    /[\u0000-\u0020\\]/.test(value)
  )
    return null;
  if (
    value.startsWith("#") ||
    (value.startsWith("/") && !value.startsWith("//"))
  )
    return value;
  try {
    const u = new URL(value);
    return ["https:", "http:", "mailto:"].includes(u.protocol) &&
      !u.username &&
      !u.password
      ? value
      : null;
  } catch {
    return null;
  }
}
const blocks = new Set([
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "blockquote",
  "horizontalRule",
  "image",
  "table",
  "codeBlock",
  "mentoraBlock",
]);
export function cleanDocument(value: unknown): RichNode {
  let count = 0,
    characters = 0;
  function node(raw: any, depth: number, parent: string): RichNode {
    if (
      !raw ||
      typeof raw !== "object" ||
      Array.isArray(raw) ||
      ++count > 15000 ||
      depth > 24
    )
      throw Error("Contenu trop volumineux ou invalide.");
    const type = raw.type;
    const allowed =
      parent === "root"
        ? type === "doc"
        : parent === "doc" ||
            ["blockquote", "tableCell", "tableHeader", "listItem"].includes(
              parent,
            )
          ? blocks.has(type)
          : ["paragraph", "heading", "codeBlock"].includes(parent)
            ? ["text", "hardBreak"].includes(type)
            : ["bulletList", "orderedList"].includes(parent)
              ? type === "listItem"
              : parent === "table"
                ? type === "tableRow"
                : parent === "tableRow"
                  ? ["tableHeader", "tableCell"].includes(type)
                  : false;
    if (!allowed) throw Error("Mise en forme non prise en charge.");
    const out: RichNode = { type };
    if(type==="mentoraBlock"){out.attrs={data:blockSchema.parse(raw.attrs?.data)};if(raw.content?.length)throw Error("Bloc invalide.");return out;}
    if (type === "text") {
      if (
        typeof raw.text !== "string" ||
        (characters += raw.text.length) > 200000
      )
        throw Error("Texte trop volumineux.");
      out.text = raw.text;
    }
    if (type === "heading")
      out.attrs = { level: raw.attrs?.level === 3 ? 3 : 2 };
    if (type === "orderedList")
      out.attrs = {
        start:
          Number.isInteger(raw.attrs?.start) &&
          raw.attrs.start > 0 &&
          raw.attrs.start < 10000
            ? raw.attrs.start
            : 1,
      };
    if (type === "image") {
      if (!imagePath.test(raw.attrs?.src || ""))
        throw Error("Importe les images avec le bouton du blog.");
      out.attrs = {
        src: raw.attrs.src,
        alt: String(raw.attrs.alt || "").slice(0, 250),
        title: String(raw.attrs.title || "").slice(0, 250),
        width: Math.min(2000, Math.max(100, Number(raw.attrs.width) || 1200)),
        height: raw.attrs.height
          ? Math.min(20000, Math.max(1, Number(raw.attrs.height) || 1))
          : undefined,
      };
    }
    if (type === "tableHeader" || type === "tableCell")
      out.attrs = {
        colspan: Math.min(10, Math.max(1, Number(raw.attrs?.colspan) || 1)),
        rowspan: Math.min(20, Math.max(1, Number(raw.attrs?.rowspan) || 1)),
      };
    if (raw.marks) {
      if (!Array.isArray(raw.marks) || raw.marks.length > 8 || type !== "text")
        throw Error("Format de texte invalide.");
      out.marks = raw.marks.map((mark: any) => {
        if (
          ["bold", "italic", "strike", "underline", "code"].includes(mark.type)
        )
          return { type: mark.type };
        if (mark.type === "link") {
          const href = safeLink(mark.attrs?.href);
          if (!href) throw Error("Lien non sécurisé ou invalide.");
          return { type: "link", attrs: { href } };
        }
        throw Error("Style non pris en charge.");
      });
    }
    if (raw.content !== undefined) {
      if (!Array.isArray(raw.content) || raw.content.length > 3000)
        throw Error("Contenu invalide.");
      out.content = raw.content.map((v: any) => node(v, depth + 1, type));
    }
    return out;
  }
  return node(value, 0, "root");
}
export const emptyDocument: RichNode = {
  type: "doc",
  content: [{ type: "paragraph" }],
};
export const articleSchema = z
  .object({
    title: z.string().trim().max(180),
    slug: z
      .string()
      .trim()
      .min(1)
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    excerpt: z.string().trim().max(500),
    category: categoryName,
    categories: z.array(categoryName).min(1).max(10).optional(),
    author: z.string().trim().max(100),
    content: z.unknown().transform((v, ctx) => {
      try {
        return cleanDocument(v);
      } catch (e) {
        ctx.addIssue({ code: "custom", message: (e as Error).message });
        return z.NEVER;
      }
    }),
    cover: z.string().regex(imagePath).or(z.literal("")),
    coverAlt: z.string().trim().max(250),
    seoTitle: z.string().trim().max(180),
    seoDescription: z.string().trim().max(320),
    socialImage: z.string().regex(imagePath).or(z.literal("")),
    featured: z.boolean(),
    slugManual: z.boolean().default(false),
  })
  .strict().transform(data=>{const selected=[...new Set((data.categories||[data.category]).map(v=>v.trim()))];return {...data,category:selected[0],categories:selected};});
export type ArticleData = z.infer<typeof articleSchema>;
export const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const slugify = (value: string) =>
  normalizeSearch(value)
    .replace(/\b[ld]['’]/g, "")
    .replace(/\bsur\b/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 140);
export function plainText(node: RichNode): string {
  return (
    (node.type==="mentoraBlock"?blockText(node.attrs?.data):node.text || "") +
    (node.content?.map(plainText).join(node.type === "doc" ? "\n" : " ") || "")
  );
}
export function readingMinutes(node: RichNode) {
  return Math.max(
    1,
    Math.ceil(plainText(node).trim().split(/\s+/).filter(Boolean).length / 220),
  );
}
export function imageIds(data: ArticleData) {
  const ids = new Set<string>();
  for (const path of [data.cover, data.socialImage])
    if (path) ids.add(path.split("/").pop()!);
  function walk(n: RichNode) {
    if (n.type === "image") ids.add(String(n.attrs!.src).split("/").pop()!);
    n.content?.forEach(walk);
  }
  walk(data.content);
  return [...ids];
}

function blockText(data:any):string{if(!data)return '';if(data.kind==='faq')return data.title+' '+data.items.map((i:any)=>i.question+' '+i.answer).join(' ');if(data.kind==='chart')return data.title+' '+data.items.map((i:any)=>i.label+' '+i.value+' '+data.unit).join(' ');return [data.title,data.body].filter(Boolean).join(' ');}
