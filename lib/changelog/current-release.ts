import {memberRelease} from '../member-release';
import {SITE_ORIGIN} from '../site';
import {query} from '../db';
import {notificationRoles} from '../discord-community/notifications';
import {webhookUrl} from './discord';
import {discordPayload} from './shared';
import {announcementArrow} from './emoji';
export function currentReleasePayload(role:string,bullet=":fleche_droite:",date=new Date().toISOString()){
 if(!/^\d{15,22}$/.test(role)||memberRelease.discordAudience!=="public")throw Error('Annonce publique indisponible.');
 const payload=discordPayload(memberRelease.id,"Les nouveautés de Mentora",{nouveautés:memberRelease.notes.slice(0,3),améliorations:memberRelease.notes.slice(3),corrections:[]},date,role,bullet);
 payload.embeds[0].description+=`\n\n[Voir les offres Black Friday](${SITE_ORIGIN}${memberRelease.guideUrl})`;
 if(payload.embeds[0].description.length>2000)throw Error('Annonce trop longue.');
 return payload;
}
export async function assertCurrentProduction(){
 if(process.env.VERCEL_ENV!=="production"||!process.env.VERCEL_DEPLOYMENT_ID)throw Error('Publication réservée à la production active.');
 const r=await fetch(`${SITE_ORIGIN}/api/version`,{cache:'no-store',signal:AbortSignal.timeout(10000),redirect:'error'});const d=await r.json();
 if(!r.ok||d.environment!=="production"||d.version!==process.env.VERCEL_DEPLOYMENT_ID)throw Error('Recharge la production active avant de publier.');
}
export async function currentReleaseDelivery(){return (await query('SELECT release_id,state,message_id,created_at FROM discord_release_deliveries WHERE release_id=$1',[memberRelease.id]))[0]||null;}
export async function sendCurrentRelease(transport:typeof fetch=fetch,verify=assertCurrentProduction,roles=()=>notificationRoles(true),arrow=announcementArrow){
 await verify();
 const existing=await currentReleaseDelivery();if(existing?.state==='published')return String(existing.message_id);if(existing)throw Error('Publication déjà tentée : vérifie Discord avant toute nouvelle action.');
 const payload=currentReleasePayload((await roles()).updates,await arrow()),url=webhookUrl();url.searchParams.set('wait','true');
 const claim=await query("INSERT INTO discord_release_deliveries(release_id,state,created_at) VALUES($1,'sending',$2) ON CONFLICT(release_id) DO NOTHING RETURNING release_id",[memberRelease.id,new Date().toISOString()]);
 if(!claim.length)throw Error('Publication déjà en cours.');
 try{
  const r=await transport(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000),redirect:'error'});
  if(!r.ok)throw Error('Envoi non confirmé.');const message=await r.json();if(!/^\d{15,22}$/.test(message.id))throw Error('Réponse Discord invalide.');
  await query("UPDATE discord_release_deliveries SET state='published',message_id=$2 WHERE release_id=$1",[memberRelease.id,message.id]);return String(message.id);
 }catch{await query("UPDATE discord_release_deliveries SET state='uncertain' WHERE release_id=$1 AND state='sending'",[memberRelease.id]);throw Error('Résultat incertain : vérifier le salon Discord. Aucun renvoi automatique.');}
}

export async function reviseCurrentRelease(transport:typeof fetch=fetch,verify=assertCurrentProduction,roles=()=>notificationRoles(),arrow=announcementArrow){
 await verify();const delivery=await currentReleaseDelivery();
 if(delivery?.state!=="published"||!/^\d{15,22}$/.test(String(delivery.message_id)))throw Error('Aucune annonce publiée à modifier.');
 const url=webhookUrl();url.pathname+=`/messages/${delivery.message_id}`;
 const before=await transport(url,{method:'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!before.ok)throw Error('Message Discord introuvable.');const old=await before.json();
 if(old.id!==delivery.message_id||!(old.content?.includes(memberRelease.title)||old.embeds?.some((e:any)=>e.footer?.text===`Mentora · Annonce ${memberRelease.id}`)))throw Error('Ce message ne correspond pas à la mise à jour.');
 const payload=currentReleasePayload((await roles()).updates,await arrow(),String(delivery.created_at));
 const updated=await transport(url,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:payload.content,embeds:payload.embeds,allowed_mentions:{parse:[],roles:[],users:[],replied_user:false}}),redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!updated.ok)throw Error('Modification Discord non confirmée.');const result=await updated.json();
 if(result.id!==delivery.message_id||result.embeds?.[0]?.title!==payload.embeds[0].title||result.embeds?.[0]?.description!==payload.embeds[0].description)throw Error('Discord n’a pas confirmé le nouveau format.');
 return String(result.id);
}
