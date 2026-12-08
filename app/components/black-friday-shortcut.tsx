"use client";
import {useEffect,useState} from "react";
import {blackFridayRemaining} from "@/lib/monetization/black-friday";
import {useFeature} from "./beta";
export const blackFridayCreditUrl="/?mobile=credits&creditSeason=black-friday#profile";
export function useBlackFridayClock(){
 const [clock,setClock]=useState<ReturnType<typeof blackFridayRemaining>|null>(null);
 useEffect(()=>{const update=()=>setClock(blackFridayRemaining());update();const timer=setInterval(update,1000);window.addEventListener("pageshow",update);document.addEventListener("visibilitychange",update);return()=>{clearInterval(timer);window.removeEventListener("pageshow",update);document.removeEventListener("visibilitychange",update);};},[]);
 return clock;
}
export function BlackFridayShortcut(){
 // Black Friday terminé : le raccourci n'est plus affiché nulle part (demande du 7 décembre 2026).
 return null;
}
export function BlackFridayShortcutArchived(){
 const enabled=useFeature("commerce"),clock=useBlackFridayClock();
 if(!enabled)return null;
 return <a className="bf-header-shortcut" href={blackFridayCreditUrl} aria-label="Black Friday : voir les offres, fin le 4 décembre à 23 h 59"><span>Black Friday</span><strong aria-live="off">{clock?.expired?"Offre terminée":clock?`${clock.days}j ${String(clock.hours).padStart(2,"0")}:${String(clock.minutes).padStart(2,"0")}:${String(clock.seconds).padStart(2,"0")}`:"—j —:—:—"}</strong></a>;
}
