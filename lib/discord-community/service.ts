import {discordInviteCode,discordInviteUrl} from "../discord-invite";
import {upgradeRolePanel} from "./member-roles";
import {SITE_ORIGIN,updateSiteLinks} from "../site";
import {createHash} from 'node:crypto';
import {query} from '../db';
import {config} from '../discord-tickets/store';
import {discordApi,DiscordFailure,type DiscordApi} from '../discord-tickets/client';
const root=SITE_ORIGIN;
const names:Record<string,string[]>={rules:['regles'],roles:['roles','notifications','choisir-mes-roles'],mobile:['mentora-mobile'],guide:['comment-ca-marche'],link:['lien-mentora'],invite:['inviter-un-reseller'],welcome:['bienvenue','nouveaux']};
export function normalized(s:string){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^[^a-z0-9]+/,'');}
export function channelKind(name:string){return Object.entries(names).find(([,v])=>v.includes(normalized(name)))?.[0];}
export const hash=(s:unknown)=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
export function textChunks(text:string){const parts:string[]=[];let rest=text;while(rest.length>3900){let n=rest.lastIndexOf('\n',3900);if(n<1)n=3900;if(n>0&&/[\uD800-\uDBFF]/.test(rest[n-1]))n--;parts.push(rest.slice(0,n));rest=rest.slice(n);}if(rest)parts.push(rest);return parts;}
export function repostPayloads(source:any,kind:string){
 if(!source.content||source.attachments?.length||source.sticker_items?.length||source.poll||source.components?.length)throw Error('Ce message nécessite une reprise manuelle de ses pièces jointes ou composants. Aucun original ne sera supprimé.');
 return textChunks(updateSiteLinks(source.content)).map((description,i)=>({allowed_mentions:{parse:[]},embeds:[...(i===0?[{color:0x883af5,image:{url:`${root}/discord/${kind}.png`}}]:[]),{description,color:0x883af5,footer:{text:'Mentora · La communauté des resellers',icon_url:`${root}/icons/icon-192.png?source=${source.id}&part=${i}`} }],nonce:`${source.id}:${i}`,enforce_nonce:true}));
}
export async function communityInventory(api:DiscordApi=discordApi){const c=await config();if(!c)throw Error('Configure le bot dans Tickets Discord.');const [channels,roles,guild]=await Promise.all([api<any[]>(`/guilds/${c.guild_id}/channels`),api<any[]>(`/guilds/${c.guild_id}/roles`),api(`/guilds/${c.guild_id}`)]);if(guild.owner_id!==c.owner_id)throw Error('Le propriétaire Discord a changé.');return {c,channels,roles,guild};}
export async function inspectChannel(kind:string,api:DiscordApi=discordApi){
 if(!['rules','roles','mobile','guide','link'].includes(kind))throw Error('Salon non autorisé.');
 const {c,channels}=await communityInventory(api),found=channels.filter(ch=>channelKind(ch.name)===kind&&[0,5].includes(ch.type));if(found.length!==1)return {kind,missing:true,sources:[]};
 const ch=found[0];let before='',all:any[]=[];
 for(let page=0;page<10;page++){const batch=await api<any[]>(`/channels/${ch.id}/messages?limit=100${before?`&before=${before}`:''}`);all.push(...batch);if(batch.length<100)break;before=batch.at(-1).id;if(page===9)throw Error('Historique trop long pour une reprise automatique.');}
 const sources=all.filter(m=>m.author?.id===c.owner_id&&m.type===0).sort((a,b)=>BigInt(a.id)<BigInt(b.id)?-1:1);
 for(const m of sources){if(!m.content&&!m.attachments?.length)throw Error('Discord masque encore les textes : active Message Content Intent.');await query("INSERT INTO discord_reposts(source_id,guild_id,channel_id,kind,source_json,source_hash,created_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",[m.id,c.guild_id,ch.id,kind,JSON.stringify(m),hash({content:m.content,attachments:m.attachments||[]}),new Date().toISOString()]);}
 return {kind,channel:ch.id,sources:await query('SELECT source_id,source_json,message_ids,state FROM discord_reposts WHERE channel_id=$1 ORDER BY source_id',[ch.id])};
}
async function repostRow(id:string){const c=await config(),row=(await query('SELECT * FROM discord_reposts WHERE source_id=$1',[id]))[0];if(!c||!row||row.guild_id!==c.guild_id)throw Error('Message introuvable.');return {c,row,source:JSON.parse(String(row.source_json))};}
export async function verifyRepost(id:string,api:DiscordApi=discordApi){const {c,row,source}=await repostRow(id);const ids=JSON.parse(String(row.message_ids));const expected=repostPayloads(source,String(row.kind));if(ids.length!==expected.length)throw Error('La copie complète n’est pas confirmée.');let combined='';for(const mid of ids){const m=await api(`/channels/${row.channel_id}/messages/${mid}`);if((m.author as any)?.id!==c.bot_id)throw Error('Auteur de la copie incorrect.');combined+=(m.embeds as any[])?.map(e=>e.description||'').join('')||'';}if(combined!==updateSiteLinks(source.content))throw Error('Les textes de la copie diffèrent de l’original.');return true;}
export async function assertSourceChannel(channel:string,kind:string,api:DiscordApi=discordApi){
 const c=await config();if(!c)throw Error('Bot non configuré.');const ch=await api(`/channels/${channel}`);if(ch.guild_id!==c.guild_id||channelKind(String(ch.name))!==kind||!['rules','roles','mobile','guide','link'].includes(kind))throw Error('Salon non autorisé.');

}
export async function publishRepost(id:string,api:DiscordApi=discordApi){
 const {row,source}=await repostRow(id);if(['published','deleted'].includes(String(row.state))){await verifyRepost(id,api);const ids=JSON.parse(String(row.message_ids));for(const [i,p] of repostPayloads(source,String(row.kind)).entries()){await api(`/channels/${row.channel_id}/messages/${ids[i]}`,'PATCH',{allowed_mentions:p.allowed_mentions,embeds:p.embeds});}return {ok:true};}
 if(row.state!=='draft')throw Error('Publication à récupérer avant de réessayer.');await assertSourceChannel(String(row.channel_id),String(row.kind),api);const current=await api(`/channels/${row.channel_id}/messages/${id}`);if(hash({content:current.content,attachments:current.attachments||[]})!==row.source_hash)throw Error('L’original a changé. Reprise manuelle nécessaire.');const payloads=repostPayloads(source,String(row.kind));
 if(!(await query("UPDATE discord_reposts SET state='publishing' WHERE source_id=$1 AND state='draft' RETURNING source_id",[id])).length)throw Error('Publication déjà en cours.');
 const ids:string[]=[];try{for(const p of payloads){const m=await api(`/channels/${row.channel_id}/messages`,'POST',p);ids.push(String(m.id));await query('UPDATE discord_reposts SET message_ids=$1 WHERE source_id=$2',[JSON.stringify(ids),id]);}await verifyRepost(id,api);await query("UPDATE discord_reposts SET state='published' WHERE source_id=$1",[id]);return {ok:true};}catch(e){const state=ids.length===0&&e instanceof DiscordFailure&&[400,401,403,404,405,429].includes(e.status)?'draft':'uncertain';await query("UPDATE discord_reposts SET state=$1 WHERE source_id=$2",[state,id]);throw e;}
}
export async function recoverRepost(id:string,api:DiscordApi=discordApi){const {c,row,source}=await repostRow(id);await assertSourceChannel(String(row.channel_id),String(row.kind),api);const messages=await api<any[]>(`/channels/${row.channel_id}/messages?limit=100`);if(['uncertain','publishing'].includes(String(row.state))&&JSON.parse(String(row.message_ids)).length===0&&messages.length<100&&!messages.some(m=>m.author?.id===c.bot_id&&m.embeds?.some((e:any)=>(String(e.footer?.text||'').startsWith(`mentora-source:${id}:`)||updateSiteLinks(String(e.footer?.icon_url||'')).startsWith(`${root}/icons/icon-192.png?source=${id}&part=`))))){await query("UPDATE discord_reposts SET state='draft' WHERE source_id=$1",[id]);return {ok:true,reset:true};}const payloads=repostPayloads(source,String(row.kind));const ids=payloads.map((_,i)=>{const matches=messages.filter(m=>m.author?.id===c.bot_id&&m.embeds?.some((e:any)=>(e.footer?.text===`mentora-source:${id}:${i}`||updateSiteLinks(String(e.footer?.icon_url||''))===`${root}/icons/icon-192.png?source=${id}&part=${i}`)));if(matches.length!==1)throw Error('Copie introuvable ou ambiguë. Aucun nouvel envoi.');return matches[0].id;});await query('UPDATE discord_reposts SET message_ids=$1 WHERE source_id=$2',[JSON.stringify(ids),id]);await verifyRepost(id,api);await query("UPDATE discord_reposts SET state='published' WHERE source_id=$1 AND state<>'deleted'",[id]);return {ok:true};}
export async function deleteOriginal(id:string,api:DiscordApi=discordApi){const {c,row}=await repostRow(id);if(row.state==='deleted')return {ok:true};if(row.state!=='published')throw Error('Vérifie la copie avant de supprimer l’original.');await verifyRepost(id,api);try{const original=await api(`/channels/${row.channel_id}/messages/${id}`);if((original.author as any)?.id!==c.owner_id||hash({content:original.content,attachments:original.attachments||[]})!==row.source_hash)throw Error('Original modifié ou auteur incorrect.');await api(`/channels/${row.channel_id}/messages/${id}`,'DELETE');}catch(e){if(!(e instanceof DiscordFailure&&e.status===404))throw e;}await query("UPDATE discord_reposts SET state='deleted' WHERE source_id=$1",[id]);return {ok:true};}
export async function createInfoChannel(kind:'invite'|'roles',api:DiscordApi=discordApi){
 const {c,channels}=await communityInventory(api);const found=channels.filter(ch=>channelKind(ch.name)===kind);if(found.length>1)throw Error('Plusieurs salons correspondent.');if(found.length===1){const prior=(await query('SELECT * FROM discord_community_panels WHERE kind=$1',[kind]))[0];if(prior?.channel_id&&prior.channel_id!==found[0].id)throw Error('Un autre salon est déjà lié.');await query("INSERT INTO discord_community_panels(kind,channel_id) VALUES($1,$2) ON CONFLICT(kind) DO UPDATE SET channel_id=excluded.channel_id,state=CASE WHEN discord_community_panels.channel_id='' THEN 'draft' ELSE discord_community_panels.state END",[kind,found[0].id]);return found[0];}
 const existing=(await query('SELECT * FROM discord_community_panels WHERE kind=$1',[kind]))[0];if(existing)throw Error('Création à vérifier avant de recommencer.');
 await query("INSERT INTO discord_community_panels(kind,channel_id,state) VALUES($1,'','creating')",[kind]);
 const parent=channels.find(ch=>channelKind(ch.name)==='rules')?.parent_id;
 try{const ch=await api(`/guilds/${c.guild_id}/channels`,'POST',{name:kind==='invite'?'🔗┃inviter-un-reseller':'⚙️┃rôles',type:0,...(parent?{parent_id:parent}:{}),topic:`mentora-community:${kind}`,permission_overwrites:[{id:c.guild_id,type:0,allow:'1024',deny:'2048'},{id:c.owner_id,type:1,allow:'117760',deny:'0'},{id:c.bot_id,type:1,allow:'117760',deny:'0'}]});await query("UPDATE discord_community_panels SET channel_id=$1,state='draft' WHERE kind=$2",[String(ch.id),kind]);return ch;}catch(e){await query("UPDATE discord_community_panels SET state='uncertain' WHERE kind=$1",[kind]);throw e;}
}
export async function publishInfo(kind:'invite'|'roles',api:DiscordApi=discordApi){
 if(kind==='roles')return upgradeRolePanel(api);
 const {c}=await communityInventory(api);const ch=await createInfoChannel(kind,api);let description='';let components:any[]=[];
 if(kind==='invite'){
  const invite=await api(`/invites/${discordInviteCode}`);if((invite.guild as any)?.id!==c.guild_id)throw Error('Le lien d’invitation ne correspond pas au serveur Mentora.');
  description='## 🔗 Invite un reseller sur Mentora\n\nTu connais quelqu’un qui fait de l’achat-revente ou qui souhaite se lancer ? Partage-lui le lien du serveur pour rejoindre la communauté.\n\n**Le lien est désormais permanent : tu peux le conserver et le partager.**\n\n```\n'+discordInviteUrl+'\n```\n\n### 💡 Où le partager ?\nAvec tes amis, tes contacts resellers ou dans ta bio. Privilégie les personnes intéressées et respecte les règles des autres communautés : pas de spam.\n\nMerci de faire grandir Mentora 💜';components=[{type:1,components:[{type:2,style:5,label:'Inviter un reseller',url:discordInviteUrl}]}];
 }
 const marker=`mentora-community:${kind}`,payload={allowed_mentions:{parse:[]},embeds:[{color:0x883af5,image:{url:`${root}/discord/${kind}.png`}},{color:0x883af5,description,footer:{text:'Mentora · La communauté des resellers',icon_url:`${root}/icons/icon-192.png?panel=${kind}`} }],components,nonce:`mentora-${kind}`,enforce_nonce:true};
 await query("INSERT INTO discord_community_panels(kind,channel_id) VALUES($1,$2) ON CONFLICT DO NOTHING",[kind,String(ch.id)]);
 const row=(await query('SELECT * FROM discord_community_panels WHERE kind=$1',[kind]))[0];if(row.message_id){await api(`/channels/${ch.id}/messages/${row.message_id}`,'PATCH',payload);return {ok:true};}
 const messages=await api<any[]>(`/channels/${ch.id}/messages?limit=100`),found=messages.filter(m=>m.author?.id===c.bot_id&&m.embeds?.some((e:any)=>(e.footer?.text===marker||updateSiteLinks(String(e.footer?.icon_url||''))===`${root}/icons/icon-192.png?panel=${kind}`)));if(found.length>1)throw Error('Panneaux multiples : vérification nécessaire.');
 if(found.length===1){await query("UPDATE discord_community_panels SET message_id=$1,state='published' WHERE kind=$2",[found[0].id,kind]);return {ok:true};}
 if(row.state!=='draft')throw Error('Publication à vérifier.');if(!(await query("UPDATE discord_community_panels SET state='publishing' WHERE kind=$1 AND state='draft' RETURNING kind",[kind])).length)throw Error('Publication en cours.');
 try{const m=await api(`/channels/${ch.id}/messages`,'POST',payload);await query("UPDATE discord_community_panels SET message_id=$1,state='published' WHERE kind=$2",[String(m.id),kind]);return {ok:true};}catch(e){await query("UPDATE discord_community_panels SET state='uncertain' WHERE kind=$1",[kind]);throw e;}
}
export async function toggleRole(i:any,api:DiscordApi=discordApi){
 const c=await config(),row=(await query("SELECT * FROM discord_community_panels WHERE kind='roles'"))[0],key=i.data?.custom_id?.slice('mentora:role:'.length),uid=i.member?.user?.id;
 if(!c||!row||!uid||i.guild_id!==c.guild_id||i.application_id!==process.env.DISCORD_TICKET_APPLICATION_ID||i.channel_id!==row.channel_id||i.message?.id!==row.message_id||!['updates','announcements'].includes(key))return 'Action indisponible.';
 const id=JSON.parse(String(row.details))[key];if(!id)return 'Rôle indisponible.';const roles=await api<any[]>(`/guilds/${c.guild_id}/roles`),role=roles.find(r=>r.id===id);if(!role||role.managed||role.permissions!=='0')return 'Ce rôle ne peut pas être attribué ici.';
 const member=await api(`/guilds/${c.guild_id}/members/${uid}`),has=(member.roles as string[]).includes(id);await api(`/guilds/${c.guild_id}/members/${uid}/roles/${id}`,has?'DELETE':'PUT');return has?'Notification retirée.':'Notification activée.';
}
export async function sendWelcome(event:{id:string;guild:string;user:string;joined:string},api:DiscordApi=discordApi,inviter=''){
 const {c,channels}=await communityInventory(api);if(event.guild!==c.guild_id)throw Error('Serveur refusé.');const matches=channels.filter(ch=>channelKind(ch.name)==='welcome'&&ch.type===0);if(matches.length!==1)throw Error('Salon bienvenue introuvable ou ambigu.');const ch=matches[0],member=await api(`/guilds/${c.guild_id}/members/${event.user}`),u=member.user as any;
 if(member.joined_at!==event.joined)throw Error('Arrivée non confirmée.');
 const inserted=await query("INSERT INTO discord_welcomes(event_id,user_id,channel_id,state,created_at) VALUES($1,$2,$3,'sending',$4) ON CONFLICT DO NOTHING RETURNING event_id",[event.id,event.user,ch.id,new Date().toISOString()]);if(!inserted.length)return {duplicate:true};
 try{
  const guild=await api(`/guilds/${c.guild_id}?with_counts=true`);
  const avatar=u.avatar?`https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=256`:`https://cdn.discordapp.com/embed/avatars/${(BigInt(u.id)>>22n)%6n}.png`;
  const name=String(member.nick||u.global_name||u.username).replace(/[\\*_~`|<>]/g,'').slice(0,80);
  const facts=[guild.approximate_member_count?`Membre n°${guild.approximate_member_count}`:'',inviter?`invité par <@${inviter}>`:''].filter(Boolean).join(' · ');
  const m=await api(`/channels/${ch.id}/messages`,'POST',{allowed_mentions:{parse:[]},nonce:hash(event.id).slice(0,24),enforce_nonce:true,embeds:[{title:`✨ Bienvenue ${name} !`,description:`${facts}\n@${String(u.username).replace(/_/g,'\\_')}`.trim(),color:0x883af5,thumbnail:{url:avatar}}]});
  await query("UPDATE discord_welcomes SET message_id=$1,state='sent' WHERE event_id=$2",[String(m.id),event.id]);return {ok:true};
 }catch(e){
  // A definite refusal sent nothing, so a later pass may retry. Anything else stays uncertain.
  if(e instanceof DiscordFailure&&[400,401,403,404,429].includes(e.status))await query('DELETE FROM discord_welcomes WHERE event_id=$1',[event.id]);
  else await query("UPDATE discord_welcomes SET state='uncertain' WHERE event_id=$1",[event.id]);
  throw e;
 }
}
