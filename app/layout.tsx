import { headers } from "next/headers";
import {SITE_ORIGIN} from "@/lib/site";
import { discordInviteUrl } from "@/lib/discord-invite";
import { after } from "next/server";
import { automaticProductionCheck } from "@/lib/changelog/service";
import { ownerPreviewUserId } from "@/lib/owner-preview";
import { LabRuntime } from "./components/lab/lab-runtime";
import { PepiteGate } from "./components/pepite/pepite-gate";
import { OwnerPreviewProvider } from "./components/owner-preview";
import { CookieBanner } from "./components/cookie-preferences";
import { cookieChoiceKey, preferenceKeys } from "@/lib/cookie-preferences";
import { BetaProvider } from "./components/beta";
import { memberRelease } from "@/lib/member-release";
import "./community.css";
import { LanguageProvider } from "./components/language";
import { AppearanceProvider } from "./components/appearance";
import { PlatformProvider } from "./components/platform-settings";
import { PwaProvider } from "./components/pwa";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./mobile-refinements.css";
import "./mobile-app.css";
import "./refonte-kit.css";
import "./brand-violet.css";
import "./workspace-desktop.css";
import "./legal.css";
import "./public-home.css";
import "./motion.css";
import "./discovery.css";
import "./service-detail.css";
import "./chat-composer.css";
import "./ambassadors.css";
import "./wallet.css";
import "./mentor-profile.css";
import "./mobile-safe-area.css";
import "./components/discord.css";
import { MotionProvider } from "./components/motion-system";
import { SuggestionWidget } from "./components/suggestions";
import { Ux2Runtime } from "./components/ux2/ux2-runtime";
import { ReleaseNotes } from "./components/release-notes";
import { UpdateBanner } from "./components/update-banner";
export const metadata: Metadata = {
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  applicationName: "Mentora",
  appleWebApp: {
    capable: true,
    title: "Mentora",
    statusBarStyle: "black-translucent",
  },
  title: "Mentora — La marketplace des resellers.",
  metadataBase: new URL(SITE_ORIGIN),
  openGraph: {
    title: "Mentora — La marketplace des resellers.",
    description:
      "Revendeurs expérimentés, communauté et guides gratuits pour progresser dans l’achat-revente.",
    type: "website",
    locale: "fr_FR",
    siteName: "Mentora",
    images: [{ url: "/mentora-logo.png", alt: "Mentora" }],
  },
  description:
    "Découvre des revendeurs expérimentés, une communauté d’entraide et quatre guides gratuits pour progresser dans l’achat-revente avec Mentora.",
};
export const viewport: Viewport = {
  themeColor: "#0b0612",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
// Identité de Mentora pour Google et les assistants IA : mêmes nom, description et liens partout.
const siteStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": SITE_ORIGIN + "/#organization",
      name: "Mentora",
      url: SITE_ORIGIN,
      logo: SITE_ORIGIN + "/mentora-logo.png",
      description:
        "Mentora est la marketplace des revendeurs : parrains expérimentés, communauté d’entraide et quatre guides gratuits pour progresser dans l’achat-revente.",
      sameAs: [discordInviteUrl],
    },
    {
      "@type": "WebSite",
      "@id": SITE_ORIGIN + "/#website",
      name: "Mentora",
      alternateName: "Mentora — La marketplace des resellers",
      url: SITE_ORIGIN,
      inLanguage: "fr-FR",
      publisher: { "@id": SITE_ORIGIN + "/#organization" },
    },
  ],
};
export const maxDuration = 60;

export default async function Layout({
  children,member,
}: {
  children: React.ReactNode;member:React.ReactNode;
}) {
  const initialUserId = await ownerPreviewUserId();
  if (process.env.VERCEL_ENV === "production") after(automaticProductionCheck);
  const ownerPreview = initialUserId !== null;
  // Posé par proxy.ts avec la CSP stricte.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="fr" data-theme="dark" data-neon="true" data-lab="on" suppressHydrationWarning>
      <head>
        {/* Démo de l'app sur l'accueil : uniquement dans l'iframe nommée "mentora-demo". Toutes les requêtes /api y sont servies par des données fictives, jamais par le vrai serveur. */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `(function(){if(window.name!=="mentora-demo")return;var oc=document.createElement("style");oc.textContent="html,body,*{overscroll-behavior:contain}";document.head.appendChild(oc);var mem={},S={getItem:function(k){return Object.prototype.hasOwnProperty.call(mem,k)?mem[k]:null},setItem:function(k,v){mem[k]=String(v)},removeItem:function(k){delete mem[k]},clear:function(){mem={}},key:function(i){return Object.keys(mem)[i]||null},get length(){return Object.keys(mem).length}};S.setItem("mentora-member-release","${memberRelease.id}");S.setItem("${cookieChoiceKey}",JSON.stringify({version:1,expiresAt:Date.now()+31536e6,appearance:false,language:false}));try{Object.defineProperty(window,"localStorage",{value:S,configurable:true});Object.defineProperty(window,"sessionStorage",{value:S,configurable:true})}catch(e){}document.documentElement.dataset.mentoraDemo="1";var F=window.fetch;window.__mentoraRealFetch=F.bind(window);var Q=window.__mentoraDemoQueue=[];window.fetch=function(input,init){var u=typeof input==="string"?input:input instanceof URL?input.href:input.url,url=new URL(u,location.href);if(url.origin===location.origin&&url.pathname.indexOf("/api/")===0){var req=typeof input==="string"||input instanceof URL?null:input;return new Promise(function(res){var go=function(){res(window.__mentoraDemo(url,init||{},req))};if(window.__mentoraDemo)go();else Q.push(go)})}return F.apply(this,arguments)};var O=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){if(new URL(u,location.href).pathname.indexOf("/api/")===0)throw new Error("demo");return O.apply(this,arguments)};if(navigator.serviceWorker)try{Object.defineProperty(navigator,"serviceWorker",{value:undefined,configurable:true})}catch(e){}})()`,
          }}
        />
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `try{var c=JSON.parse(localStorage.getItem("${cookieChoiceKey}")||"null");var a=(!${ownerPreview}||c?.version===1&&c.expiresAt>Date.now()&&c.appearance===true)?JSON.parse(localStorage.getItem("${preferenceKeys.appearance}")||"{}"):{};document.documentElement.dataset.reduceMotion=String(a?.reduceMotion===true);document.documentElement.dataset.theme=a?.dark!==false?"dark":"light";document.documentElement.dataset.neon=a?.neon!==false?"true":"false";}catch(e){}`,
          }}
        />
        {/* UX v2 : active pour tout le monde (posé avant l'affichage pour éviter un flash). */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `document.documentElement.dataset.ux2="on"`,
          }}
        />
        <script
          nonce={nonce}
          suppressHydrationWarning
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteStructuredData).replace(/</g, "\\u003c") }}
        />
      </head>
      <body>
        <OwnerPreviewProvider initialUserId={initialUserId}>
          <LanguageProvider>
            <AppearanceProvider>
              <MotionProvider>
                <PwaProvider />
                <UpdateBanner />
                <CookieBanner />
                <ReleaseNotes />
                <PlatformProvider>
                  <BetaProvider>
                    <div id="workspace-route">{children}</div>
                    {member}
                    <Ux2Runtime />
                    <LabRuntime />
                    <PepiteGate />
              <SuggestionWidget />
                  </BetaProvider>
                </PlatformProvider>
              </MotionProvider>
            </AppearanceProvider>
          </LanguageProvider>
        </OwnerPreviewProvider>
      </body>
    </html>
  );
}
