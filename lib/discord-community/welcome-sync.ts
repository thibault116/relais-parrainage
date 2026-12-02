import {createHash} from 'node:crypto';
import {query} from '../db';
import {config} from '../discord-tickets/store';
import {discordApi,DiscordFailure,type DiscordApi} from '../discord-tickets/client';
import {channelKind,sendWelcome} from './service';
// Detects arrivals without a permanent Gateway socket: short passes triggered by site traffic.
// Only members who joined after the first pass are greeted, never the existing community.
type Uses=Record<string,{uses:number;inviter:string}>;
type Member={user:{id:string;bot?:boolean};joined_at:string};
export const welcomeEventId=(guild:string,user:string,joined:string)=>createHash('sha256').update(`${guild}:${user}:${joined}`).digest('hex');
async function inviteUses(guild:string,api:DiscordApi):Promise<Uses|null>{
 try{
  const list=await api<{code:string;uses?:number;inviter?:{id:string}}[]>(`/guilds/${guild}/invites`);
  return Object.fromEntries(list.sort((a,b)=>a.code<b.code?-1:1).map(i=>[i.code,{uses:i.uses||0,inviter:i.inviter?.id||''}]));
 }catch(e){
  if(e instanceof DiscordFailure&&e.status===403)return null;
  throw e;
 }
}
// An inviter is named only when the invite counters explain every arrival of the pass.
export function provenInviter(before:Uses|null,after:Uses|null,arrivals:number){
 if(!before||!after||!arrivals)return '';
 const used=Object.entries(after).map(([code,i])=>({inviter:i.inviter,n:i.uses-(before[code]?.uses||0)})).filter(i=>i.n>0);
 const inviters=new Set(used.map(i=>i.inviter));
 return used.reduce((sum,i)=>sum+i.n,0)===arrivals&&inviters.size===1?[...inviters][0]:'';
}
export async function syncWelcomes(api:DiscordApi=discordApi,now=new Date()){
 const c=await config();
 if(!c)return {skipped:true};
 const stamp=now.toISOString();
 await query("INSERT INTO discord_welcome_sync(id,since) VALUES('main',$1) ON CONFLICT DO NOTHING",[stamp]);
 const [row]=await query("UPDATE discord_welcome_sync SET run_at=$1 WHERE id='main' AND run_at<$2 RETURNING since,invites",[stamp,new Date(now.getTime()-50000).toISOString()]);
 if(!row)return {skipped:true};
 const report=async(status:string)=>{await query("UPDATE discord_welcome_sync SET status=$1 WHERE id='main'",[status]);return {status};};
 try{
  const channels=await api<{name:string;type:number}[]>(`/guilds/${c.guild_id}/channels`);
  if(channels.filter(ch=>ch.type===0&&channelKind(ch.name)==='welcome').length!==1)return report('Salon bienvenue introuvable ou en double.');
  const first=await inviteUses(c.guild_id,api);
  // One page covers 1,000 members; the server has far fewer.
  const members=await api<Member[]>(`/guilds/${c.guild_id}/members?limit=1000`);
  const uses=await inviteUses(c.guild_id,api);
  // Someone joined while reading: the next pass sees a consistent state.
  if(JSON.stringify(first)!==JSON.stringify(uses))return report('Arrivée en cours, nouvelle lecture dans une minute.');
  const from=Math.max(Date.parse(String(row.since)),now.getTime()-86400000);
  const known=new Set((await query('SELECT event_id FROM discord_welcomes')).map(w=>String(w.event_id)));
  const arrivals=members.filter(m=>!m.user.bot&&Date.parse(m.joined_at)>from)
   .map(m=>({id:welcomeEventId(c.guild_id,m.user.id,m.joined_at),guild:c.guild_id,user:m.user.id,joined:m.joined_at}))
   .filter(e=>!known.has(e.id)).sort((a,b)=>Date.parse(a.joined)-Date.parse(b.joined));
  const inviter=provenInviter(row.invites?JSON.parse(String(row.invites)):null,uses,arrivals.length);
  await query("UPDATE discord_welcome_sync SET invites=$1 WHERE id='main'",[uses?JSON.stringify(uses):'']);
  for(const event of arrivals.slice(0,10))await sendWelcome(event,api,inviter);
  return report(uses?'Actif, avec les invitants.':'Actif, sans les invitants : donne la permission « Gérer le serveur » au rôle Mentora sur Discord.');
 }catch(e){
  return report(e instanceof DiscordFailure&&e.status===403?`Bloqué : active « Server Members Intent » pour le bot Mentora et vérifie ses droits dans le salon bienvenue. ${e.message}`:`En erreur : ${(e as Error).message}`);
 }
}
let last=0;
export async function welcomeTick(){
 if(process.env.VERCEL_ENV!=='production'||Date.now()-last<60000)return;
 last=Date.now();
 try{await syncWelcomes();}catch{console.error('WELCOME_SYNC_FAILED');}
}
