"use client";
import { useEffect, useRef } from "react";
import { homeCss, homeHtml } from "./home-markup";
import { initHome } from "./home-init";
import * as demoHome from "./home-markup-demo";
import { initHome as initDemoHome } from "./home-init-demo";
import { FxCursors } from "./fx-cursors";

/** FAQ de l'accueil lue dans la page elle-même, pour que les données Google restent identiques au texte affiché. */
function faqStructuredData(html: string) {
  const plain = (v: string) => v.replace(/<[^>]*>/g, "").trim();
  const mainEntity = [...html.matchAll(/<div class="qa[^"]*"><button>([\s\S]*?)<span class="pm"><\/span><\/button><div class="ans"><div><p>([\s\S]*?)<\/p>/g)].map(([, q, a]) => ({
    "@type": "Question",
    name: plain(q),
    acceptedAnswer: { "@type": "Answer", text: plain(a) },
  }));
  if (!mainEntity.length) return null;
  return JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity }).replace(/</g, "\\u003c");
}
const faqData = { live: faqStructuredData(homeHtml), demo: faqStructuredData(demoHome.homeHtml) };

export type HomeAction = "signup" | "login" | "beginner" | "mentor" | "help" | "account" | "guides";

const FONTS = "https://fonts.googleapis.com/css2?family=Manrope:wght@600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap";

/** Page d'accueil publique : rendue dans un shadow root pour garder son style à l'abri du reste du site. */
export function NewPublicHome({ signedIn, onAction, demo = false }: { signedIn: boolean; onAction: (action: HomeAction) => void; demo?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const action = useRef(onAction);
  action.current = onAction;

  useEffect(() => {
    if (!document.querySelector(`link[data-accueil-fonts]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = FONTS;
      link.dataset.accueilFonts = "1";
      document.head.appendChild(link);
    }
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
    root.innerHTML = demo ? `<style>${demoHome.homeCss}</style>${demoHome.homeHtml}` : `<style>${homeCss}</style>${homeHtml}`;
    if (signedIn) {
      const login = root.querySelector<HTMLAnchorElement>(".navr .login");
      if (login) { login.textContent = "Mon espace"; login.dataset.act = "account"; }
      root.querySelector<HTMLElement>('.navr .btn[data-act="signup"]')?.remove();
    }
    const mh = root.getElementById("mh") as HTMLElement;
    const cleanup = (demo ? initDemoHome : initHome)(root, mh, (a: HomeAction) => action.current(a));
    // lien vers une section (ex. depuis le blog : /?accueil=1#faq) : on y descend une fois la page en place
    const jump = () => {
      const h = location.hash.slice(1), id = h === "guide" ? "comment" : h;
      const target = id ? root.getElementById(id) : null;
      if (target) target.scrollIntoView({ block: "start", behavior: "instant" });
    };
    const jumpTimer = window.setTimeout(jump, 120);
    window.addEventListener("hashchange", jump);
    const prev = document.documentElement.style.background;
    document.documentElement.style.background = "#08030b";
    return () => { cleanup(); window.clearTimeout(jumpTimer); window.removeEventListener("hashchange", jump); document.documentElement.style.background = prev; };
  }, [signedIn, demo]);

  const faq = demo ? faqData.demo : faqData.live;
  const page = (
    <>
      {faq && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faq }} />}
      <div ref={host} className="accueil-v2-host" style={{ display: "block", width: "100%" }} />
    </>
  );
  return demo ? <>{page}<FxCursors /></> : page;
}
