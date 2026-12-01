"use client";
import {useEffect,useRef,useState} from "react";
import {authClient} from "@/lib/auth-client";
import {useRolePreview} from "./role-preview";
import {useFeature} from "./beta";
import {usePlatformSettings} from "./platform-settings";
import {SITE_ORIGIN} from "@/lib/site";
export function DiscordLinkPrompt({joinUrl}:{joinUrl:string}){
 return <><span className="discord-link-copy">Associe ton compte Discord à Mentora</span><a className="discord-link-action" href={`${SITE_ORIGIN}/api/discord-account/connect`}>Associer</a><a className="discord-join-action" href={joinUrl} target="_blank" rel="noopener noreferrer">Rejoindre le Discord</a></>;
}
export function DiscordLinkBanner(){
 const {data:session}=authClient.useSession();
 const preview=useRolePreview(),enabled=useFeature("discordAccount"),{discordUrl}=usePlatformSettings();
 const owner=!!session?.user&&!preview;
 const [linked,setLinked]=useState<boolean|null>(null),banner=useRef<HTMLElement>(null);
 useEffect(()=>{
  if(!owner||!enabled)return;
  const abort=new AbortController();
  const load=async()=>{try{const r=await fetch("/api/discord-account",{cache:"no-store",signal:abort.signal});if(r.ok){const d=await r.json();if(!abort.signal.aborted)setLinked(d.linked===true);}}catch{}};
  void load();const timer=setInterval(()=>{if(document.visibilityState==="visible")void load();},30000);
  window.addEventListener("focus",load);window.addEventListener("mentora-discord-synced",load);
  return()=>{abort.abort();clearInterval(timer);window.removeEventListener("focus",load);window.removeEventListener("mentora-discord-synced",load);};
 },[owner,enabled]);
 const show=owner&&enabled&&linked===false;
 useEffect(()=>{
  if(!show||!banner.current)return;
  const update=()=>document.documentElement.style.setProperty("--discord-link-banner-height",`${banner.current?.getBoundingClientRect().height||0}px`);
  update();const observer=new ResizeObserver(update);observer.observe(banner.current);
  return()=>{observer.disconnect();document.documentElement.style.removeProperty("--discord-link-banner-height");};
 },[show]);
 if(!show)return null;
 return <><aside className="discord-link-banner" aria-label="Associer mon compte Discord" ref={banner}><DiscordLinkPrompt joinUrl={discordUrl}/></aside><div className="discord-link-spacer" aria-hidden="true"/></>;
}
