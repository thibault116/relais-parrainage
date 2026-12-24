"use client";
import { LabWord } from "./lab/lab-core";
import {useCallback,useEffect,useMemo,useState} from "react";
import {AdminChangelog} from "./admin-changelog";
import {AdminDiscordTickets} from "./admin-discord-tickets";
// Owner-only Discord tab: write as the Mentora bot in any channel, now or later, and manage what it posted.
type Channel={id:string;name:string;category:string;voice?:boolean};
type Row={id:string;channel_id:string;channel_name:string;payload:string;send_at:string;state:string;message_id:string;error:string;created_at:string;sent_at:string};
type Live={id:string;author:string;bot:boolean;content:string;embed:{title:string;description:string}|null;at:string;pinned:boolean};
type Form={channel:string;content:string;card:boolean;title:string;color:string;image:string;banner:string;buttonLabel:string;buttonUrl:string;role:string;pin:boolean;later:boolean;when:string};
const bannerNames:[string,string][]=[["","Aucune"],["link","Lien Mentora"],["guide","Comment ça marche"],["mobile","Mentora mobile"],["invite","Inviter un reseller"],["rules","Règles"],["roles","Rôles"],["debutant","Tuto débutant"],["parrains","Tuto parrains"],["credits","Les crédits"]];
const blank:Form={channel:"",content:"",card:false,title:"",color:"#883af5",image:"",banner:"",buttonLabel:"",buttonUrl:"",role:"",pin:false,later:false,when:""};
const saved="mentora-discord-draft",known="mentora-discord-known-channels";
const stateLabel:Record<string,string>={scheduled:"Programmé",sending:"Envoi en cours",sent:"Envoyé",failed:"Refusé par Discord",uncertain:"Envoi incertain",cancelled:"Annulé",deleted:"Supprimé"};
const date=(v:string)=>new Date(v).toLocaleString("fr-FR",{dateStyle:"short",timeStyle:"short"});
const local=(d:Date)=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
async function api(path:string,body?:unknown){
const r=await fetch(path,{cache:"no-store",...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
const d=await r.json().catch(()=>({error:"Réponse illisible."}));
if(!r.ok)throw Error(d.error||"Action impossible.");
return d;
}
export function AdminDiscord(){
const [data,setData]=useState<{guild:string;channels:Channel[];roles:{id:string;name:string}[];outbox:Row[]}|null>(null);
const [form,setForm]=useState<Form>(blank);
const [editing,setEditing]=useState<Row|null>(null);
const [confirm,setConfirm]=useState("");
const [busy,setBusy]=useState(false);
const [error,setError]=useState("");
const [status,setStatus]=useState("");
const [rev,setRev]=useState(0);
const [syncedAt,setSyncedAt]=useState("");
const [live,setLive]=useState<Live[]|null>(null);
const [liveEdit,setLiveEdit]=useState<{id:string;content:string}|null>(null);
const load=useCallback(async()=>{const d=await api("/api/admin/discord-messages");setData(d);setSyncedAt(new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}));return d;},[]);
useEffect(()=>{
try{const d=JSON.parse(localStorage.getItem(saved)||"null");if(d)setForm({...blank,...d,later:false,when:""});}catch{}
void load().catch(e=>setError(e.message));
// While the tab is open, due messages leave on time even without other visitors.
const t=setInterval(()=>void load().catch(()=>{}),30000);
return ()=>clearInterval(t);
},[load]);
useEffect(()=>{if(!editing)localStorage.setItem(saved,JSON.stringify(form));},[form,editing]);
const loadLive=useCallback(async(channel:string)=>{if(!channel){setLive(null);return;}try{setLive((await api("/api/admin/discord-messages?channel="+channel)).messages);}catch(e){setLive(null);setError((e as Error).message);}},[]);
useEffect(()=>{void loadLive(form.channel);},[form.channel,loadLive]);
// Re-reads the server on demand: channels, roles, scheduled messages and the panels below.
async function sync(){
if(busy)return;setBusy(true);setError("");setStatus("");
try{
let before:string[]|null=null;try{before=JSON.parse(localStorage.getItem(known)||"null");}catch{}
const d=await api("/api/admin/discord-messages");setData(d);setSyncedAt(new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}));
await loadLive(form.channel);setRev(v=>v+1);
const ids=d.channels.map((c:Channel)=>c.id);localStorage.setItem(known,JSON.stringify(ids));
const added=before?d.channels.filter((c:Channel)=>!before!.includes(c.id)):[];const removed=before?before.filter(id=>!ids.includes(id)).length:0;
setStatus(`Synchronisé avec Discord : ${d.channels.length} salons et ${d.roles.length} rôles.`+(added.length?` Nouveaux : ${added.map((c:Channel)=>"#"+c.name).join(", ")}.`:"")+(removed?` ${removed} salon${removed>1?"s":""} supprimé${removed>1?"s":""} de Discord.`:"")+(before&&!added.length&&!removed?" Aucun changement depuis la dernière synchronisation.":""));
}catch(e){setError((e as Error).message);}finally{setBusy(false);}
}
const set=<K extends keyof Form>(k:K,v:Form[K])=>{setForm(f=>({...f,[k]:v}));setConfirm("");};
const channel=data?.channels.find(c=>c.id===form.channel);
const groups=useMemo(()=>{const m=new Map<string,Channel[]>();for(const c of data?.channels||[])m.set(c.category,[...(m.get(c.category)||[]),c]);return [...m];},[data]);
const max=form.card?4000:2000;
const empty=!form.content.trim()&&!(form.card&&(form.title||form.image||form.banner));
const buttonBad=!!(form.buttonLabel||form.buttonUrl)&&!(form.buttonLabel.trim()&&/^https:\/\/\S+$/.test(form.buttonUrl));
const tooLong=form.content.length>max;
const scheduled=(data?.outbox||[]).filter(r=>r.state==="scheduled"||r.state==="sending");
const history=(data?.outbox||[]).filter(r=>!["scheduled","sending"].includes(r.state));
async function run(work:()=>Promise<unknown>,done:string){
if(busy)return;setBusy(true);setError("");setStatus("");
try{await work();setStatus(done);await load();}catch(e){setError((e as Error).message);}finally{setBusy(false);setConfirm("");}
}
const look=(f:Form)=>({content:f.content,...(f.card?{title:f.title||undefined,color:f.color,image:f.image||undefined,banner:f.banner||undefined}:{}),...(f.buttonLabel&&f.buttonUrl?{button:{label:f.buttonLabel,url:f.buttonUrl}}:{})});
const draftOf=(f:Form)=>({channel:f.channel,...look(f),role:f.role||undefined,pin:f.pin||undefined,sendAt:f.later&&f.when?new Date(f.when).toISOString():undefined});
function submit(){
if(!form.channel||empty||tooLong||buttonBad)return;
if(form.later&&(!form.when||new Date(form.when)<=new Date())){setError("Choisis une date dans le futur.");return;}
if(editing){void run(async()=>{await api("/api/admin/discord-messages",{action:"edit",id:editing.id,change:look(form)});setEditing(null);setForm(blank);},"Message modifié sur Discord.");return;}
if(confirm!=="send"){setConfirm("send");return;}
void run(async()=>{const d=await api("/api/admin/discord-messages",{action:"send",draft:draftOf(form)});if(d.row?.state==="failed"||d.row?.state==="uncertain")throw Error(d.row.error||"Envoi non confirmé.");setForm(f=>({...blank,channel:f.channel}));localStorage.removeItem(saved);await loadLive(form.channel);},form.later?"Message programmé.":"Message envoyé.");
}
function reuse(r:Row,edit:boolean){
const d=JSON.parse(r.payload);
setForm({...blank,channel:r.channel_id,content:d.content||"",card:!!(d.title||d.image||d.banner),title:d.title||"",color:d.color||"#883af5",image:d.image||"",banner:d.banner||"",buttonLabel:d.button?.label||"",buttonUrl:d.button?.url||"",role:edit?"":d.role||"",pin:edit?false:!!d.pin});
setEditing(edit?r:null);setConfirm("");window.scrollTo({top:0,behavior:"smooth"});
}
const link=(r:{channel_id:string;message_id:string})=>data&&`https://discord.com/channels/${data.guild}/${r.channel_id}/${r.message_id}`;
return <section className="adc">
<header className="adc-head"><h2>Écrire avec le bot Mentora</h2><p>Les messages partent dans le serveur au nom du bot. Personne n’est mentionné, sauf le rôle que tu choisis ; @everyone et @here ne notifient jamais.</p><div className="adc-actions adc-sync"><button type="button" className="adc-primary" disabled={busy} onClick={()=>void sync()}>{busy?"Synchronisation…":"Synchroniser avec Discord"}</button>{syncedAt&&<span className="adc-hint">Dernière lecture du serveur à {syncedAt}</span>}</div></header>
{error&&<p className="adc-error" role="alert">{error}</p>}
{status&&<p className="adc-status" role="status">{status}</p>}
<form className="adc-card adc-form" onSubmit={e=>{e.preventDefault();submit();}}>
{editing&&<p className="adc-note">Modification du message envoyé dans #{editing.channel_name}. <button type="button" className="adc-link" onClick={()=>{setEditing(null);setForm(blank);}}>Annuler la modification</button></p>}
<label>Salon<select required disabled={!!editing} value={form.channel} onChange={e=>set("channel",e.target.value)}><option value="">Choisis un salon</option>{groups.map(([cat,list])=><optgroup key={cat} label={cat||"Sans catégorie"}>{list.map(c=><option key={c.id} value={c.id}>{c.voice?"🔊 ":"#"}{c.name}</option>)}</optgroup>)}</select></label>
<div className="adc-switch" role="group" aria-label="Format"><button type="button" aria-pressed={!form.card} onClick={()=>set("card",false)}>Texte</button><button type="button" aria-pressed={form.card} onClick={()=>set("card",true)}>Carte</button></div>
{form.card&&<label>Bannière du bot<select value={form.banner} onChange={e=>set("banner",e.target.value)}>{bannerNames.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>}
{form.card&&<div className="adc-row"><label>Titre<input maxLength={256} value={form.title} onChange={e=>set("title",e.target.value)}/></label><label className="adc-color">Couleur<input type="color" value={form.color} onChange={e=>set("color",e.target.value)}/></label></div>}
<label>Message<textarea rows={7} value={form.content} onChange={e=>set("content",e.target.value)} placeholder="**gras**, *italique*, > citation, liens…"/><small className={tooLong?"adc-over":""}>{form.content.length} / {max}</small></label>
<div className="adc-row adc-button-row"><label>Bouton (texte)<input maxLength={80} value={form.buttonLabel} onChange={e=>set("buttonLabel",e.target.value)} placeholder="Ouvrir Mentora"/></label><label>Lien du bouton<input type="url" inputMode="url" value={form.buttonUrl} onChange={e=>set("buttonUrl",e.target.value)} placeholder="https://…"/></label></div>
{buttonBad&&<small className="adc-over">Le bouton a besoin d’un texte et d’un lien https.</small>}
{form.card&&<label>Image (lien https)<input type="url" inputMode="url" value={form.image} onChange={e=>set("image",e.target.value)} placeholder="https://…"/></label>}
{!editing&&<>
<label>Mentionner un rôle<select value={form.role} onChange={e=>set("role",e.target.value)}><option value="">Aucune mention</option>{data?.roles.map(r=><option key={r.id} value={r.id}>@{r.name}</option>)}</select></label>
<label className="adc-check"><input type="checkbox" checked={form.pin} onChange={e=>set("pin",e.target.checked)}/>Épingler le message dans le salon</label>
<label className="adc-check"><input type="checkbox" checked={form.later} onChange={e=>{set("later",e.target.checked);if(e.target.checked&&!form.when)set("when",local(new Date(Date.now()+3600000)));}}/>Programmer l’envoi</label>
{form.later&&<label>Date et heure<input type="datetime-local" min={local(new Date())} value={form.when} onChange={e=>set("when",e.target.value)}/></label>}
</>}
<div className="adc-preview" aria-label="Aperçu">
<span className="adc-preview-label">Aperçu</span>
{form.role&&<span className="adc-mention">@{data?.roles.find(r=>r.id===form.role)?.name}</span>}
{form.card&&form.banner&&<img className="adc-banner" src={`/discord/${form.banner}.png`} alt=""/>}
{form.card?<div className="adc-embed" style={{borderColor:form.color}}>{form.title&&<strong>{form.title}</strong>}<p>{form.content}</p>{form.image&&<img src={form.image} alt=""/>}{form.banner&&<small className="adc-footer">Mentora · La communauté des resellers</small>}</div>:<p>{form.content||"Ton message apparaîtra ici."}</p>}
{form.buttonLabel&&<span className="adc-link-button">{form.buttonLabel} ↗</span>}
</div>
<button className="adc-primary" disabled={busy||!form.channel||empty||tooLong||buttonBad}>{editing?"Enregistrer la modification":confirm==="send"?`Confirmer : ${form.later?"programmer":"envoyer"} dans #${channel?.name}`:form.later?"Programmer":"Envoyer"}</button>
{confirm==="send"&&<button type="button" className="adc-link" onClick={()=>setConfirm("")}>Revenir au message</button>}
</form>
<h3>Programmés</h3>
<p className="adc-hint">Un message programmé part à l’heure prévue dès que le site est ouvert (par toi ou un membre). Garde cet onglet ouvert pour un envoi pile à l’heure.</p>
{scheduled.length?scheduled.map(r=>{const d=JSON.parse(r.payload);return <article className="adc-card adc-item" key={r.id}>
<header><strong>#{r.channel_name}</strong><span>{stateLabel[r.state]} · {date(r.send_at)}</span></header>
<p>{d.title?`${d.title} — `:""}{d.content}</p>
{r.state==="scheduled"&&<div className="adc-actions">
<button disabled={busy} onClick={()=>confirm===`now-${r.id}`?void run(()=>api("/api/admin/discord-messages",{action:"send-now",id:r.id}),"Message envoyé."):setConfirm(`now-${r.id}`)}>{confirm===`now-${r.id}`?"Confirmer l’envoi":"Envoyer maintenant"}</button>
<button disabled={busy} onClick={()=>void run(async()=>{await api("/api/admin/discord-messages",{action:"cancel",id:r.id});reuse(r,false);},"Programmation annulée : le message est revenu dans l’éditeur.")}>Modifier</button>
<button disabled={busy} onClick={()=>void run(()=>api("/api/admin/discord-messages",{action:"cancel",id:r.id}),"Programmation annulée.")}>Annuler</button>
</div>}
</article>;}):<p className="adc-hint">Aucun message programmé.</p>}
<h3>Historique</h3>
{history.length?history.map(r=>{const d=JSON.parse(r.payload);return <article className="adc-card adc-item" key={r.id}>
<header><strong>#{r.channel_name}</strong><span>{stateLabel[r.state]||r.state} · {date(r.sent_at||r.send_at)}</span></header>
<p>{d.title?`${d.title} — `:""}{d.content}</p>
{r.error&&<p className="adc-error">{r.error}</p>}
<div className="adc-actions">
{r.state==="sent"&&<a href={link(r)||"#"} target="_blank" rel="noreferrer">Voir sur Discord</a>}
{r.state==="sent"&&<button disabled={busy} onClick={()=>reuse(r,true)}>Modifier</button>}
{r.state==="sent"&&<button disabled={busy} onClick={()=>confirm===`del-${r.id}`?void run(()=>api("/api/admin/discord-messages",{action:"delete",id:r.id}),"Message supprimé de Discord."):setConfirm(`del-${r.id}`)}>{confirm===`del-${r.id}`?"Confirmer la suppression":"Supprimer"}</button>}
<button disabled={busy} onClick={()=>reuse(r,false)}>Dupliquer</button>
</div>
</article>;}):<p className="adc-hint">Aucun message envoyé depuis cet onglet.</p>}
{form.channel&&<>
<h3>Derniers messages de #{channel?.name}</h3>
{live?.length?live.map(m=><article className={`adc-card adc-item${m.bot?" adc-bot":""}`} key={m.id}>
<header><strong>{m.author}{m.bot&&" · bot"}{m.pinned&&" · 📌"}</strong><span>{date(m.at)}</span></header>
{liveEdit?.id===m.id?<textarea rows={4} value={liveEdit.content} onChange={e=>setLiveEdit({id:m.id,content:e.target.value})}/>:<p>{m.embed?`${m.embed.title}${m.embed.title&&m.embed.description?" — ":""}${m.embed.description}`:m.content}</p>}
{m.bot&&<div className="adc-actions">
{!m.embed&&(liveEdit?.id===m.id?<><button disabled={busy||!liveEdit.content.trim()} onClick={()=>void run(async()=>{await api("/api/admin/discord-messages",{action:"message-edit",channel:form.channel,message:m.id,content:liveEdit.content});setLiveEdit(null);await loadLive(form.channel);},"Message modifié.")}><LabWord plain="Enregistrer" precise="Enregistrer le message"/></button><button onClick={()=>setLiveEdit(null)}>Annuler</button></>:<button disabled={busy} onClick={()=>setLiveEdit({id:m.id,content:m.content})}>Modifier</button>)}
{!editing&&<button disabled={busy||empty||tooLong||buttonBad} onClick={()=>confirm===`rep-${m.id}`?void run(async()=>{await api("/api/admin/discord-messages",{action:"message-replace",channel:form.channel,message:m.id,draft:look(form)});await loadLive(form.channel);},"Message remplacé sur Discord."):setConfirm(`rep-${m.id}`)}>{confirm===`rep-${m.id}`?"Confirmer : remplacer par l’éditeur":"Remplacer par l’éditeur"}</button>}
<button disabled={busy} onClick={()=>void run(async()=>{await api("/api/admin/discord-messages",{action:"message-pin",channel:form.channel,message:m.id,pin:!m.pinned});await loadLive(form.channel);},m.pinned?"Message désépinglé.":"Message épinglé.")}>{m.pinned?"Désépingler":"Épingler"}</button>
<button disabled={busy} onClick={()=>confirm===`live-${m.id}`?void run(async()=>{await api("/api/admin/discord-messages",{action:"message-delete",channel:form.channel,message:m.id});await loadLive(form.channel);},"Message supprimé."):setConfirm(`live-${m.id}`)}>{confirm===`live-${m.id}`?"Confirmer la suppression":"Supprimer"}</button>
</div>}
</article>):<p className="adc-hint">{live?"Aucun message dans ce salon.":"Lecture du salon…"}</p>}
</>}
<details className="adc-card adc-more"><summary>Annonces des nouveautés</summary><AdminChangelog key={rev}/></details>
<details className="adc-card adc-more"><summary>Tickets, rôles et salons du bot</summary><AdminDiscordTickets key={rev}/></details>
</section>;
}
