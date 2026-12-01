"use client";
import {CreditCoin} from "./credit-coin";
import {useEffect,useState} from 'react';
import {Gift,Rocket,Layers,ChartNoAxesColumnIncreasing,Crown,Star} from 'lucide-react';
import {blackFridayEndsAt,blackFridayRemaining} from '@/lib/monetization/black-friday';
import type {rechargeOffers} from '@/lib/monetization/catalog';
const format=(n:number)=>n.toLocaleString('fr-FR');
const money=(n:number)=>(n/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const captions=['Idéal pour tester Mentora','Le pack le plus choisi','Plus de crédits, plus d’opportunités','Le maximum de crédits'];
const icons=[Rocket,Layers,ChartNoAxesColumnIncreasing,Crown];
export function BlackFridayOffers({offers,onSelect}:{offers:typeof rechargeOffers;onSelect:(id:string)=>void}){
 const [remaining,setRemaining]=useState<ReturnType<typeof blackFridayRemaining>|null>(null);
 useEffect(()=>{const update=()=>setRemaining(blackFridayRemaining());update();const timer=setInterval(update,1000);document.addEventListener('visibilitychange',update);window.addEventListener('pageshow',update);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('pageshow',update);}},[]);
 return <section className="bf-private-offers" aria-label="Offres Black Friday">
 <div className="bf-deadline bf-exclusive"><span className="bf-exclusive-label">ÉDITION LIMITÉE</span><h2>Les bonus Black Friday</h2><p>Se termine le <time dateTime={blackFridayEndsAt}>vendredi 4 décembre à 23 h 59</time> · heure de Paris</p>{remaining?.expired?<p role="status">Offre terminée</p>:<div className="bf-countdown" role="timer" aria-label="Temps restant avant la fin de l’offre">{(['days','hours','minutes','seconds'] as const).map((key,i)=><span key={key}><b>{remaining?String(remaining[key]).padStart(2,'0'):'—'}</b><small>{['jours','heures','minutes','secondes'][i]}</small></span>)}</div>}</div>
 <div className="bf-offer-grid">{offers.map((p,i)=>{const Icon=icons[i]||Gift;return <button key={p.id} className={`bf-offer-card ${i===2?'best':''}`} disabled={!remaining||remaining.expired} onClick={()=>onSelect(p.id)}>{i===2&&<span className="bf-best-badge"><Star size={17} fill="currentColor"/>Meilleure offre</span>}<div className="bf-pack-title"><Icon size={42} aria-hidden="true"/><strong>Pack {p.name}</strong></div><p>{captions[i]}</p><div className="bf-credit-block"><span className="bf-coin"><CreditCoin small/></span><b>{format(p.purchasedCredits)} crédits</b><span className="bf-bonus">+ {format(p.bonusCredits)} offerts</span><strong>{format(p.credits)} crédits<small>au total</small></strong></div><strong className="bf-pack-price">{money(p.cents)}</strong><span className="bf-gift-value"><Gift size={30} aria-hidden="true"/><span><b>≈ {[6,10,18,33][i]} €</b><small>de crédits offerts</small></span></span></button>})}</div>
 </section>;
}
