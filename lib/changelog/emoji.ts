import {config} from '../discord-tickets/store';
import {discordApi,type DiscordApi} from '../discord-tickets/client';
export async function announcementArrow(api:DiscordApi=discordApi){
 const settings=await config();if(!settings)throw Error('Serveur Discord non configuré.');
 const emojis=await api<{id:string;name:string;animated?:boolean;available?:boolean}[]>(`/guilds/${settings.guild_id}/emojis`);
 const emoji=emojis.find(e=>e.name==='fleche_droite'&&e.animated&&e.available!==false&&/^\d{15,22}$/.test(e.id));
 if(!emoji)throw Error('L’emoji animé fleche_droite est absent ou indisponible sur le serveur Mentora.');
 return `<a:fleche_droite:${emoji.id}>`;
}
