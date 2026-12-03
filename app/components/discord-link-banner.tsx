"use client";
import {useEffect,useRef,useState} from "react";
import {authClient} from "@/lib/auth-client";
import {useRolePreview} from "./role-preview";
import {useFeature} from "./beta";
import {usePlatformSettings} from "./platform-settings";
import {SITE_ORIGIN} from "@/lib/site";
import {DiscordLogo} from "./discord-logo";
export type DiscordStep="link"|"join"|"done";
/** Both steps are required: account linked and present on the server. An unknown membership never blocks anyone. */
export function discordStep(d:{linked?:boolean;account?:{status:string}|null;dm?:{member:boolean|null}}):DiscordStep{
 if(!d.linked||d.account?.status==="revoked")return "link";
 return d.dm?.member===false?"join":"done";
}
export function DiscordLinkPrompt({joinUrl,step="link"}:{joinUrl:string;step?:DiscordStep}){
 const join=<a className={`discord-join-action${step==="join"?" discord-only-action":""}`} href={joinUrl} target="_blank" rel="noopener noreferrer">Rejoindre le Discord</a>;
 return <><span className="discord-link-copy"><DiscordLogo badge size={20}/><span>{step==="join"?"Compte relié. Rejoins maintenant le Discord Mentora":"Associe ton compte Discord et rejoins le serveur"}<small>Reçois tes notifications Mentora en message privé.</small></span></span>{join}{step==="link"&&<a className="discord-link-action" href={`${SITE_ORIGIN}/api/discord-account/connect`}>Lier mon compte</a>}</>;
}
export function DiscordLinkBanner(){
 const {data:session}=authClient.useSession();
 const preview=useRolePreview(),enabled=useFeature("discordAccount"),{discordUrl}=usePlatformSettings();
 const owner=!!session?.user&&!preview;
 const [step,setStep]=useState<DiscordStep|null>(null),banner=useRef<HTMLElement>(null);
 useEffect(()=>{
  if(!owner||!enabled)return;
  const abort=new AbortController();
  const load=async()=>{try{const r=await fetch("/api/discord-account",{cache:"no-store",signal:abort.signal});if(r.ok){const d=await r.json();if(!abort.signal.aborted)setStep(discordStep(d));}}catch{}};
  void load();const timer=setInterval(()=>{if(document.visibilityState==="visible")void load();},30000);
  window.addEventListener("focus",load);window.addEventListener("mentora-discord-synced",load);
  return()=>{abort.abort();clearInterval(timer);window.removeEventListener("focus",load);window.removeEventListener("mentora-discord-synced",load);};
 },[owner,enabled]);
 const show=owner&&enabled&&(step==="link"||step==="join");
 useEffect(()=>{
  if(!show||!banner.current)return;
  const update=()=>document.documentElement.style.setProperty("--discord-link-banner-height",`${banner.current?.getBoundingClientRect().height||0}px`);
  update();const observer=new ResizeObserver(update);observer.observe(banner.current);
  return()=>{observer.disconnect();document.documentElement.style.removeProperty("--discord-link-banner-height");};
 },[show]);
 if(!show)return null;
 return <><aside className="discord-link-banner" aria-label="Associer mon compte Discord" ref={banner}><DiscordLinkPrompt joinUrl={discordUrl} step={step!}/></aside><div className="discord-link-spacer" aria-hidden="true"/></>;
}
