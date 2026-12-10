"use client";
// Blog (compte propriétaire) : même bannière et même pied de page que la nouvelle accueil, sans effet de curseur.
// Le haut et le bas sont repris tels quels de l'accueil et affichés dans un shadow root pour garder leur style.
import { useEffect, useRef } from "react";
import { homeCss, homeHtml } from "../components/accueil/home-markup-demo";

const FONTS = "https://fonts.googleapis.com/css2?family=Manrope:wght@600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap";
const HOME = "/?accueil=1";

// liens internes de l'accueil (#comment, #faq…) : ils ramènent sur l'accueil à la bonne section ; l'onglet Blog est actif
const link = (h: string) => h.replace(/href="#/g, `href="${HOME}#`);
const fix = (h: string) => link(h).replace(/<a href="\/blog">/g, '<a href="/blog" class="on" aria-current="page">');
const between = (a: string, b: string) => { const i = homeHtml.indexOf(a); return i < 0 ? "" : homeHtml.slice(i, homeHtml.indexOf(b, i)); };
const TOP_RAW = between('<nav class="nav"', "<main");
const TOP = fix(TOP_RAW), TOP_PLAIN = link(TOP_RAW);
const FOOT = fix(between('<div class="foot">', "\n</main>"));

// active : l'onglet mis en avant (le blog par défaut ; null pour les autres pages comme l'aide)
export function HomeChrome({ part, signedIn = false, active = "blog" }: { part: "top" | "bottom"; signedIn?: boolean; active?: "blog" | null }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!document.querySelector("link[data-accueil-fonts]")) {
      const link = document.createElement("link");
      link.rel = "stylesheet"; link.href = FONTS; link.dataset.accueilFonts = "1";
      document.head.appendChild(link);
    }
    const el = host.current; if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    root.innerHTML = part === "top"
      ? `<style>${homeCss}.mh{min-height:0}.nav{position:relative;background:#08030b;border-bottom:1px solid var(--line)}@media (min-width:901px){.nav{background:rgba(8,3,11,.94);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4)}}.spot{display:none}</style><div class="mh">${active ? TOP : TOP_PLAIN}</div>`
      : `<style>${homeCss}.mh{min-height:0}</style><div class="mh"><div class="wrap">${FOOT}</div></div>`;
    // « Se connecter » / « Rejoindre » : connecté → son espace ; sinon → connexion ou inscription
    const onClick = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("[data-act]");
      if (!a) return;
      e.preventDefault();
      window.location.href = signedIn ? "/" : a.getAttribute("data-act") === "login" ? "/?connexion=1" : "/?inscription=1";
    };
    root.addEventListener("click", onClick);
    // pastille violette sous l'onglet Blog
    const place = () => {
      const ind = root.querySelector<HTMLElement>(".tabs .ind"), on = root.querySelector<HTMLElement>(".tabs a.on");
      if (ind && on) { ind.style.width = on.offsetWidth + "px"; ind.style.transform = `translateX(${on.offsetLeft}px)`; }
      const bar = root.querySelector<HTMLElement>(".mtabs"), mon = root.querySelector<HTMLElement>(".mtabs a.on");
      if (bar && mon) bar.scrollLeft = mon.offsetLeft - (bar.clientWidth - mon.offsetWidth) / 2;
    };
    const raf = requestAnimationFrame(place);
    document.fonts?.ready.then(place).catch(() => {});
    window.addEventListener("resize", place);
    return () => { cancelAnimationFrame(raf); root.removeEventListener("click", onClick); window.removeEventListener("resize", place); };
  }, [part, signedIn, active]);
  return <div ref={host} style={part === "top" ? { position: "sticky", top: 0, zIndex: 50, display: "block" } : { display: "block", background: "#08030b" }} />;
}
