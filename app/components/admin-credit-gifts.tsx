"use client";
import {useEffect,useRef,useState} from "react";
import {CreditCoin} from "./credit-coin";
type Member={id:string;name:string;balance:number};
type Gift={id:string;owner_id:string;admin_id:string;name:string;credits:number;reason:string;created_at:string};
async function request(path:string,body?:unknown){const r=await fetch(path,{cache:"no-store",method:body?"POST":"GET",headers:{"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok)throw Error(d.error||"Connexion impossible. Réessaie.");return d;}
export function AdminCreditGifts({userId,onClose}:{userId?:string;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),key=useRef(crypto.randomUUID());
 const [member,setMember]=useState<Member|null>(null),[history,setHistory]=useState<Gift[]>([]),[max,setMax]=useState(100000),[amount,setAmount]=useState(""),[reason,setReason]=useState(""),[review,setReview]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[success,setSuccess]=useState(""),[loaded,setLoaded]=useState(false),[more,setMore]=useState(false);
 const path=`/api/admin/credit-grants${userId?`?userId=${encodeURIComponent(userId)}`:""}`;
 useEffect(()=>{let active=true;dialog.current?.showModal();const saved:{el:HTMLElement;overflow:string;overscroll:string}[]=[];let parent=dialog.current?.parentElement;while(parent){saved.push({el:parent,overflow:parent.style.overflow,overscroll:parent.style.overscrollBehavior});parent.style.overflow="hidden";parent.style.overscrollBehavior="none";parent=parent.parentElement;}const stop=(e:TouchEvent)=>{if(!dialog.current?.contains(e.target as Node))e.preventDefault();};document.addEventListener("touchmove",stop,{passive:false});
 request(path).then(d=>{if(active){setMember(d.member);setHistory(d.history);setMax(d.max);setMore(d.history.length===50);setLoaded(true);}}).catch(e=>{if(active)setError(e.message);});
 return()=>{active=false;document.removeEventListener("touchmove",stop);for(const {el,overflow,overscroll} of saved){el.style.overflow=overflow;el.style.overscrollBehavior=overscroll;}};},[path]);
 async function submit(){
  if(busy||success)return;
  const credits=Number(amount);
  if(!Number.isSafeInteger(credits)||credits<1||credits>max||reason.length>200){setError(`Saisis un entier entre 1 et ${max.toLocaleString("fr-FR")} crédits.`);return;}
  setBusy(true);setError("");
  try{
   if(!review){const d=await request(path);setMember(d.member);setReview(true);return;}
   const result=await request("/api/admin/credit-grants",{userId,credits,reason:reason.trim(),key:key.current});
   setMember(result.member);setSuccess(`${credits.toLocaleString("fr-FR")} crédits ont été ajoutés au compte de ${result.member.name}.`);
   window.dispatchEvent(new Event("mentora-billing-updated"));
   const updated=await request(path).catch(()=>null);if(updated){setHistory(updated.history);setMore(updated.history.length===50);}
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <dialog className="admin-credit-gift-dialog" ref={dialog} aria-labelledby="gift-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}} onClose={()=>{if(!busy)onClose();}}>
 <header><h2 id="gift-title">{userId?"Ajouter des crédits":"Crédits offerts"}</h2><button aria-label="Fermer" disabled={busy} onClick={onClose}>×</button></header>
 {error&&<p role="alert">{error}</p>}
 {!loaded&&!error&&<p role="status">Chargement…</p>}
 {userId&&member&&<><div className="gift-member"><CreditCoin small/><div><strong>{member.name}</strong><span>Solde actuel : {member.balance.toLocaleString("fr-FR")} crédits</span></div></div>
 {success?<p className="gift-success" role="status">{success}</p>:<form onSubmit={e=>{e.preventDefault();void submit();}}>
 {!review?<><label>Crédits à offrir<input autoFocus type="number" min={1} max={max} step={1} required inputMode="numeric" value={amount} disabled={busy} onChange={e=>setAmount(e.target.value)}/></label><small>Maximum : {max.toLocaleString("fr-FR")} crédits par attribution.</small><label>Motif (facultatif)<input list="gift-reasons" maxLength={200} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)}/></label><datalist id="gift-reasons">{["Concours","Récompense","Black Friday","Geste commercial","Autre"].map(v=><option key={v} value={v}/>)}</datalist></>:<div className="gift-summary"><p>Utilisateur <strong>{member.name}</strong></p><p>Solde actuel <strong>{member.balance.toLocaleString("fr-FR")} crédits</strong></p><p>Crédits à offrir <strong>+ {Number(amount).toLocaleString("fr-FR")}</strong></p><p>Nouveau solde <strong>{(member.balance+Number(amount)).toLocaleString("fr-FR")} crédits</strong></p>{reason&&<p>Motif <span>{reason}</span></p>}</div>}
 <div className="gift-actions"><button type="button" disabled={busy} onClick={onClose}>Annuler</button><button className="btn" disabled={busy} type="submit">{busy?"En cours…":review?`Confirmer l’envoi de ${Number(amount).toLocaleString("fr-FR")} crédits` : "Envoyer les crédits"}</button></div>
 </form>}</>}
 {loaded&&<section><h3>Historique des crédits offerts</h3>{!history.length&&<p>Aucune attribution.</p>}{history.map(g=><article className="gift-history-row" key={g.id}><div><strong>{g.name}</strong><small>{new Date(g.created_at).toLocaleString("fr-FR")}</small>{g.reason&&<p>{g.reason}</p>}<details><summary>Détails de l’attribution</summary><small>Transaction : {g.id}<br/>Bénéficiaire : {g.owner_id}<br/>Administrateur : {g.admin_id}</small></details></div><b>+{Number(g.credits).toLocaleString("fr-FR")}</b></article>)}{more&&<button disabled={busy} onClick={async()=>{setBusy(true);try{const d=await request(`${path}${userId?"&":"?"}offset=${history.length}`);setHistory(v=>[...v,...d.history]);setMore(d.history.length===50);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>Voir plus</button>}</section>}
 </dialog>;
}
