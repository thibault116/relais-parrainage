"use client";
import { useEffect, useRef } from "react";
import { homeCss, homeHtml } from "./home-markup";
import { initHome } from "./home-init";

export type HomeAction = "signup" | "login" | "beginner" | "mentor" | "help" | "account";

const FONTS = "https://fonts.googleapis.com/css2?family=Manrope:wght@600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap";

/** Page d'accueil publique : rendue dans un shadow root pour garder son style à l'abri du reste du site. */
export function NewPublicHome({ signedIn, onAction }: { signedIn: boolean; onAction: (action: HomeAction) => void }) {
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
    root.innerHTML = `<style>${homeCss}</style>${homeHtml}`;
    if (signedIn) {
      const login = root.querySelector<HTMLAnchorElement>(".navr .login");
      if (login) { login.textContent = "Mon espace"; login.dataset.act = "account"; }
      root.querySelector<HTMLElement>('.navr .btn[data-act="signup"]')?.remove();
    }
    const mh = root.getElementById("mh") as HTMLElement;
    const cleanup = initHome(root, mh, (a: HomeAction) => action.current(a));
    const prev = document.documentElement.style.background;
    document.documentElement.style.background = matchMedia("(max-width: 900px)").matches ? "#08030b" : "#131116";
    return () => { cleanup(); document.documentElement.style.background = prev; };
  }, [signedIn]);

  return <div ref={host} className="accueil-v2-host" style={{ display: "block", width: "100%" }} />;
}
