import {createHash,randomUUID} from 'node:crypto';
import {query} from '../db';
import {config} from '../discord-tickets/store';
import {SITE_ORIGIN} from '../site';
import {discordApi,DiscordFailure,type DiscordApi} from '../discord-tickets/client';
// Owner-only composer: free messages from the Mentora bot, sent now or at a chosen time.
// Mentions never ping anyone except the one role the owner picks; @everyone and @here stay inert.
export type Draft={channel:string;content:string;title?:string;color?:string;image?:string;banner?:string;button?:{label:string;url:string};role?:string;pin?:boolean;sendAt?:string};
// Banners already used by the bot's community cards (public/discord/*.png).
export const banners=['link','guide','mobile','invite','rules','roles','debutant','parrains','credits'] as const;
export type OutboxRow={id:string;channel_id:string;channel_name:string;payload:string;send_at:string;state:string;message_id:string;error:string;created_at:string;sent_at:string};
const snowflake=/^\d{15,22}$/;
export async function composerInventory(api:DiscordApi=discordApi){
const c=await config();if(!c)throw Error('Bot Discord non configuré.');
const [channels,roles]=await Promise.all([api<any[]>(`/guilds/${c.guild_id}/channels`),api<any[]>(`/guilds/${c.guild_id}/roles`)]);
const categories=new Map(channels.filter(ch=>ch.type===4).map(ch=>[String(ch.id),{name:String(ch.name),position:Number(ch.position)}]));
// Text, announcement, and the text chat of voice and stage channels.
const text=channels.filter(ch=>[0,5,2,13].includes(ch.type)).map(ch=>{const cat=categories.get(String(ch.parent_id));return {id:String(ch.id),name:String(ch.name),category:cat?.name||'',...([2,13].includes(ch.type)?{voice:true}:{}),sort:[cat?.position??-1,Number(ch.position)]};});
text.sort((a,b)=>a.sort[0]-b.sort[0]||a.sort[1]-b.sort[1]);
// Forums cannot receive a plain message, but the owner may need their id to link them.
const forums=channels.filter(ch=>[15,16].includes(ch.type)).map(ch=>({id:String(ch.id),name:String(ch.name)}));
return {guild:c.guild_id,forums,channels:text.map(({sort,...ch})=>ch),roles:roles.filter(r=>String(r.id)!==c.guild_id&&!r.managed).sort((a,b)=>b.position-a.position).map(r=>({id:String(r.id),name:String(r.name)}))};
}
export function messageBody(d:Draft){
const card=!!(d.title||d.image||d.banner);
const ping=d.role?`<@&${d.role}>`:'';
const content=card?ping:[ping,d.content].filter(Boolean).join(' ');
const color=parseInt((d.color||'#883af5').slice(1),16);
// A banner reproduces the bot's community cards: picture on top, then the text with the Mentora footer.
const embeds=!card?[]:d.banner?[{color,image:{url:`${SITE_ORIGIN}/discord/${d.banner}.png?v=2`}},{title:d.title||undefined,description:d.content||undefined,color,image:d.image?{url:d.image}:undefined,footer:{text:'Mentora · La communauté des resellers',icon_url:`${SITE_ORIGIN}/icons/icon-192.png`}}]:[{title:d.title||undefined,description:d.content||undefined,color,image:d.image?{url:d.image}:undefined}];
const components=d.button?[{type:1,components:[{type:2,style:5,label:d.button.label,url:d.button.url}]}]:[];
return {content,embeds,components,allowed_mentions:d.role?{parse:[],roles:[d.role]}:{parse:[]}};
}
const draftOf=(row:OutboxRow)=>JSON.parse(row.payload) as Draft;
const fail=(e:unknown)=>e instanceof DiscordFailure&&e.status>=400&&e.status<500;
export async function queueMessage(d:Draft,api:DiscordApi=discordApi,now=new Date()){
const inv=await composerInventory(api);
const channel=inv.channels.find(ch=>ch.id===d.channel);if(!channel)throw Error('Salon introuvable.');
if(d.role&&!inv.roles.some(r=>r.id===d.role))throw Error('Rôle refusé.');
if(!d.content.trim()&&!d.title&&!d.image&&!d.banner)throw Error('Message vide.');
if(d.banner&&!banners.includes(d.banner as typeof banners[number]))throw Error('Bannière inconnue.');
const at=d.sendAt?new Date(d.sendAt):now;if(Number.isNaN(at.getTime()))throw Error('Date invalide.');
const id=randomUUID();
await query("INSERT INTO discord_outbox(id,channel_id,channel_name,payload,send_at,state,created_at) VALUES($1,$2,$3,$4,$5,'scheduled',$6)",[id,channel.id,channel.name,JSON.stringify(d),at.toISOString(),now.toISOString()]);
if(at<=now)await deliver(id,api);
return (await query<OutboxRow>('SELECT * FROM discord_outbox WHERE id=$1',[id]))[0];
}
export async function deliver(id:string,api:DiscordApi=discordApi){
const [row]=await query<OutboxRow>("UPDATE discord_outbox SET state='sending' WHERE id=$1 AND state='scheduled' RETURNING *",[id]);if(!row)return;
const d=draftOf(row);
try{
const m=await api<{id:string}>(`/channels/${row.channel_id}/messages`,'POST',{...messageBody(d),nonce:createHash('sha256').update(id).digest('hex').slice(0,24),enforce_nonce:true});
let note='';
if(d.pin)await api(`/channels/${row.channel_id}/pins/${m.id}`,'PUT').catch(()=>{note='Envoyé, mais pas épinglé : vérifie la permission « Gérer les messages ».';});
await query("UPDATE discord_outbox SET state='sent',message_id=$1,sent_at=$2,error=$3 WHERE id=$4",[String(m.id),new Date().toISOString(),note,id]);
}catch(e){
// A Discord refusal sent nothing; anything else may have gone through, so it is never resent automatically.
await query('UPDATE discord_outbox SET state=$1,error=$2 WHERE id=$3',[fail(e)?'failed':'uncertain',(e as Error).message,id]);
}
}
export async function runDueMessages(api:DiscordApi=discordApi,now=new Date()){
const due=await query<{id:string}>("SELECT id FROM discord_outbox WHERE state='scheduled' AND send_at<=$1 ORDER BY send_at LIMIT 5",[now.toISOString()]);
for(const r of due)await deliver(r.id,api);
return due.length;
}
let last=0;
export async function outboxTick(){
if(process.env.VERCEL_ENV!=='production'||Date.now()-last<30000)return;
last=Date.now();
try{await runDueMessages();}catch{console.error('DISCORD_OUTBOX_FAILED');}
}
const row=async(id:string)=>{const [r]=await query<OutboxRow>('SELECT * FROM discord_outbox WHERE id=$1',[id]);if(!r)throw Error('Message introuvable.');return r;};
export async function cancelMessage(id:string){
if(!(await query("UPDATE discord_outbox SET state='cancelled' WHERE id=$1 AND state='scheduled' RETURNING id",[id])).length)throw Error('Ce message n’est plus programmé.');
}
export async function sendNow(id:string,api:DiscordApi=discordApi){
await row(id);await deliver(id,api);return row(id);
}
export async function editSent(id:string,change:Pick<Draft,'content'|'title'|'color'|'image'|'banner'|'button'>,api:DiscordApi=discordApi){
const r=await row(id);if(r.state!=='sent')throw Error('Seul un message envoyé peut être modifié.');
const d={...draftOf(r),...change};
const {content,embeds,components}=messageBody(d);
await api(`/channels/${r.channel_id}/messages/${r.message_id}`,'PATCH',{content,embeds,components,allowed_mentions:{parse:[]}});
await query('UPDATE discord_outbox SET payload=$1 WHERE id=$2',[JSON.stringify(d),id]);
return row(id);
}
export async function deleteSent(id:string,api:DiscordApi=discordApi){
const r=await row(id);if(r.state!=='sent')throw Error('Seul un message envoyé peut être supprimé.');
await deleteBotMessage(r.channel_id,r.message_id,api);
await query("UPDATE discord_outbox SET state='deleted' WHERE id=$1",[id]);
}
export async function listOutbox(){
return query<OutboxRow>('SELECT * FROM discord_outbox ORDER BY created_at DESC LIMIT 60');
}
// The latest messages of a channel, so the owner sees the context and can manage the bot's own posts.
export async function channelMessages(channel:string,api:DiscordApi=discordApi){
const inv=await composerInventory(api);if(!inv.channels.some(ch=>ch.id===channel))throw Error('Salon introuvable.');
const c=await config();
const list=await api<any[]>(`/channels/${channel}/messages?limit=100`);
return list.slice(0,25).map(m=>({id:String(m.id),author:String(m.author?.global_name||m.author?.username||''),bot:String(m.author?.id)===c?.bot_id,content:String(m.content||''),embed:m.embeds?.[0]?{title:String(m.embeds[0].title||''),description:String(m.embeds[0].description||'')}:null,at:String(m.timestamp),pinned:!!m.pinned}));
}
async function botMessage(channel:string,message:string,api:DiscordApi){
if(!snowflake.test(channel)||!snowflake.test(message))throw Error('Message invalide.');
const c=await config();const m=await api<any>(`/channels/${channel}/messages/${message}`);
if(!c||String(m.author?.id)!==c.bot_id)throw Error('Seuls les messages du bot Mentora peuvent être gérés ici.');
return m;
}
export async function deleteBotMessage(channel:string,message:string,api:DiscordApi=discordApi){
try{await botMessage(channel,message,api);}catch(e){if(e instanceof DiscordFailure&&e.status===404)return;throw e;}
await api(`/channels/${channel}/messages/${message}`,'DELETE').catch(e=>{if(!(e instanceof DiscordFailure&&e.status===404))throw e;});
}
export async function editBotText(channel:string,message:string,content:string,api:DiscordApi=discordApi){
const m=await botMessage(channel,message,api);
if(m.embeds?.length||m.components?.length)throw Error('Ce message a une carte ou des boutons : modifie-le depuis son outil d’origine.');
await api(`/channels/${channel}/messages/${message}`,'PATCH',{content,allowed_mentions:{parse:[]}});
}
export async function togglePin(channel:string,message:string,pin:boolean,api:DiscordApi=discordApi){
await botMessage(channel,message,api);
await api(`/channels/${channel}/pins/${message}`,pin?'PUT':'DELETE');
}
// Rewrites an existing bot message (text, card, banner, button) in place: no new message, nobody pinged.
export async function replaceBotMessage(channel:string,message:string,d:Omit<Draft,'channel'|'role'|'pin'|'sendAt'>,api:DiscordApi=discordApi){
await botMessage(channel,message,api);
if(d.banner&&!banners.includes(d.banner as typeof banners[number]))throw Error('Bannière inconnue.');
const {content,embeds,components}=messageBody({...d,channel});
await api(`/channels/${channel}/messages/${message}`,'PATCH',{content,embeds,components,allowed_mentions:{parse:[]}});
}
