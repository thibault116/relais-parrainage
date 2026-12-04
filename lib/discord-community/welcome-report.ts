import {query} from '../db';
import {config} from '../discord-tickets/store';
import {discordApi,type DiscordApi} from '../discord-tickets/client';
// Owner diagnostic: the latest arrivals as Discord lists them, and whether each one was greeted.
export async function welcomeReport(api:DiscordApi=discordApi){
const c=await config();if(!c)return {error:'Discord non configuré.'};
const members=await api<{user:{id:string;username:string;bot?:boolean};joined_at:string|null;pending?:boolean;flags?:number}[]>(`/guilds/${c.guild_id}/members?limit=1000`);
const greeted=new Set((await query('SELECT user_id FROM discord_welcomes')).map(w=>String(w.user_id)));
const latest=[...members].sort((a,b)=>String(b.joined_at).localeCompare(String(a.joined_at))).slice(0,5);
const guild=await api<{system_channel_id:string|null}>(`/guilds/${c.guild_id}`);
const sys=guild.system_channel_id?await api<{type:number;timestamp:string;author:{id:string;username:string}}[]>(`/channels/${guild.system_channel_id}/messages?limit=50`).catch((e:Error)=>e.message):'aucun salon système';
const joins=Array.isArray(sys)?sys.filter(m=>m.type===7).slice(0,5).map(m=>({name:m.author.username,at:m.timestamp,stillHere:members.some(x=>x.user.id===m.author.id),greeted:greeted.has(m.author.id)})):sys;
return {joins,total:members.length,latest:latest.map(m=>({name:m.user.username,joined:m.joined_at,bot:!!m.user.bot,pending:!!m.pending,flags:m.flags||0,greeted:greeted.has(m.user.id)}))};
}
