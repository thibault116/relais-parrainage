"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import { memberGuides } from "@/lib/guides-catalog";
/** L’ordre de lecture : les guides publics, puis celui des membres (lib/guides-prives.ts). */
const order: { slug: string; title: string }[] = [...memberGuides, { slug: "vendre-ailleurs-que-vinted", title: "Poste partout, pas que sur Vinted" }];
import { GuideCover } from "./guide-pieces";
import "./guide-article.css";

const sentence = (t: string) => {
  const s = t.replace(/\s+/g, " ").trim();
  return s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s;
};

/** Le contenu d'un guide sans son ancien habillage (logo, dégradés, encadrés, numéros) : il reste le texte, les photos et les liens. */
export function readGuide(source: string) {
  const d = new DOMParser().parseFromString(source, "text/html"),
    root = d.body;
  const all = (q: string) => [...root.querySelectorAll<HTMLElement>(q)];
  const make = (tag: string, cls: string, ...kids: (Node | string)[]) => {
    const e = d.createElement(tag);
    if (cls) e.className = cls;
    e.append(...kids);
    return e;
  };
  const intro = root.querySelector(".lede, .intro"),
    lead = intro?.textContent?.trim() || "";
  intro?.remove();
  root.querySelector("h1")?.remove();
  all(".top, .eyebrow, .hero, .footer, .note, script, style").forEach((e) => e.remove());

  all("h1").forEach((e) => {
    e.querySelectorAll("br").forEach((b) => b.replaceWith(" "));
    e.replaceWith(make("h2", "", sentence(e.textContent || "")));
  });
  all("h2, h3").forEach((e) => {
    const text = e.textContent || "",
      clean = text.replace(/^\d+\s*(?:\.|—)\s*/, "");
    if (e.closest(".product")) e.replaceWith(make("h3", "", clean));
    else if (clean !== text) e.replaceWith(make("h2", "", clean));
  });
  all(".photo-card").forEach((e) => {
    const img = e.querySelector("img"),
      bad = !!e.querySelector(".red"),
      text = e.querySelector("p")?.textContent || "",
      label = bad ? "À éviter" : "À copier";
    if (!img) return;
    img.alt = `${label} : ${text}`;
    e.replaceWith(make("figure", bad ? "ga-bad" : "ga-good", img, make("figcaption", "", make("b", "", label), text)));
  });
  all(".product").forEach((e) => {
    const name = e.querySelector("h3")?.textContent || "",
      img = e.querySelector("img"),
      a = e.querySelector("a");
    if (img) img.alt = "";
    if (a) {
      a.textContent = "Voir le produit";
      a.setAttribute("aria-label", `Voir le produit : ${name} (nouvel onglet)`);
    }
    e.replaceWith(make("li", "", ...(img ? [make("span", "ga-thumb", img)] : []), ...e.querySelectorAll("h3, p, a")));
  });
  all(".products").forEach((e) => e.replaceWith(make("ul", "ga-gear", ...e.children)));
  all("p").forEach((p) => {
    const b = p.firstElementChild,
      side = /^Les \+/.test(b?.textContent || "") ? "Pour" : /^Les [−-]/.test(b?.textContent || "") ? "Contre" : "";
    if (!side || !b) return;
    b.remove();
    const text = (p.textContent || "").trim();
    p.replaceWith(make("div", "ga-side", make("h3", "", side), make("p", "", text.charAt(0).toUpperCase() + text.slice(1))));
  });
  all(".ga-side + .ga-side").forEach((e) => {
    const first = e.previousElementSibling!;
    const pair = make("div", "ga-two");
    first.replaceWith(pair);
    pair.append(first, e);
  });
  all(".two, .pair, .compare, .strip, .example").forEach((e) => {
    e.className = e.matches(".strip") ? "ga-tip" : e.matches(".example") ? "ga-example" : e.matches(".compare") ? "ga-two ga-photos" : "ga-two";
  });
  all(".block, .box, .page").forEach((e) => !e.parentElement?.matches(".ga-two") && e.replaceWith(...e.childNodes));
  all("*").forEach((e) => {
    for (const a of [...e.attributes]) {
      if (a.name === "class" ? !/^ga-/.test(a.value) : !["src", "alt", "href", "target", "rel", "aria-label", "data-copy", "type"].includes(a.name)) e.removeAttribute(a.name);
    }
  });
  const parts = all("h2").map((e, i) => ((e.id = `guide-partie-${i + 1}`), { id: e.id, title: (e.textContent || "").replace("*", "") }));
  return { lead, parts, html: root.innerHTML };
}

export function GuideArticle({ slug, title, source, copied, onCopy, onOpen }: { slug: string; title: string; source: string; copied: boolean; onCopy: () => void; onOpen: (slug: string) => void }) {
  const guide = useMemo(() => readGuide(source), [source]);
  const body = useRef<HTMLDivElement>(null);
  const [said, setSaid] = useState(""),
    [current, setCurrent] = useState("");
  const at = order.findIndex((g) => g.slug === slug),
    next = order[(at + 1) % order.length];
  useEffect(() => {
    const seen = new IntersectionObserver((list) => list.forEach((e) => e.isIntersecting && setCurrent(e.target.id)), { rootMargin: "-90px 0px -65% 0px" });
    body.current?.querySelectorAll("h2[id]").forEach((h) => seen.observe(h));
    return () => seen.disconnect();
  }, [guide]);
  async function press(e: React.MouseEvent) {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-copy]");
    if (!button) return;
    const code = button.dataset.copy || "";
    try {
      await navigator.clipboard.writeText(code);
      button.textContent = "Copié";
      setSaid(`Code ${code} copié.`);
      setTimeout(() => {
        button.textContent = "Copier le code";
        setSaid("");
      }, 2200);
    } catch {
      const text = button.parentElement?.querySelector("strong");
      if (text) getSelection()?.selectAllChildren(text);
      setSaid("Copie impossible ici. Le code est sélectionné.");
    }
  }
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  return (
    <article className="ga">
      <header className="ga-head">
        <div>
          <h1>{title}</h1>
          {guide.lead && <p className="ga-lead">{guide.lead}</p>}
          <button type="button" className="ga-link" onClick={onCopy}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? "Lien copié" : "Copier le lien du guide"}
          </button>
        </div>
        <GuideCover slug={slug} />
      </header>
      <div className={`ga-body${guide.parts.length > 1 ? "" : " ga-wide"}`}>
        {guide.parts.length > 1 && (
          <nav className="ga-toc" aria-label="Dans ce guide">
            {guide.parts.map((p) => (
              <button type="button" key={p.id} aria-current={current === p.id ? "true" : undefined} onClick={() => go(p.id)}>
                {p.title}
              </button>
            ))}
          </nav>
        )}
        <GuideText html={guide.html} onClick={press} innerRef={body} />
      </div>
      <p className="ga-said" role="status">{said}</p>
      <button type="button" className="ga-next" onClick={() => onOpen(next.slug)}>
        <GuideCover slug={next.slug} />
        <span>
          <small>À lire ensuite</small>
          <b>{next.title}</b>
        </span>
        <ArrowRight size={22} aria-hidden="true" />
      </button>
    </article>
  );
}
/** Contenu écrit par Mentora, déjà débarrassé de ses scripts par le serveur et de ses attributs par readGuide. */
function GuideText({ html, onClick, innerRef }: { html: string; onClick: (e: React.MouseEvent) => void; innerRef: React.RefObject<HTMLDivElement | null> }) {
  const inner = useMemo(() => ({ __html: html }), [html]);
  return <div className="ga-text" ref={innerRef} onClick={onClick} dangerouslySetInnerHTML={inner} />;
}
