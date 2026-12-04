import {query} from '../db';
import {config} from '../discord-tickets/store';
import {discordApi,type DiscordApi} from '../discord-tickets/client';
// Owner diagnostic: the latest arrivals as Discord lists them, and whether each one was greeted.
export async function welcomeReport(api:DiscordApi=discordApi){
const c=await config();if(!c)return {error:'Discord non configuré.'};
const members=await api<{user:{id:string;username:string;bot?:boolean};joined_at:string|null;pending?:boolean;flags?:number}[]>(`/guilds/${c.guild_id}/members?limit=1000`);
const greeted=new Set((await query('SELECT user_id FROM discord_welcomes')).map(w=>String(w.user_id)));
const latest=[...members].sort((a,b)=>String(b.joined_at).localeCompare(String(a.joined_at))).slice(0,5);
return {total:members.length,latest:latest.map(m=>({name:m.user.username,joined:m.joined_at,bot:!!m.user.bot,pending:!!m.pending,flags:m.flags||0,greeted:greeted.has(m.user.id)}))};
}
