import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {query,database} from '../lib/db';
import {migrateDiscordTickets} from '../lib/discord-tickets/store';
import {migrateDiscordCommunity} from '../lib/discord-community/store';
import {channelKind,textChunks,repostPayloads,inspectChannel,publishRepost,deleteOriginal,toggleRole,sendWelcome} from '../lib/discord-community/service';
import {syncWelcomes,provenInviter} from '../lib/discord-community/welcome-sync';
import {DiscordFailure,type DiscordApi} from '../lib/discord-tickets/client';
if(process.env.DATABASE_URL||process.env.VERCEL)throw Error('Isolated local test only');
const cwd=process.cwd(),dir=await mkdtemp(join(tmpdir(),'mentora-community-'));process.chdir(dir);
try{
 await migrateDiscordTickets();await migrateDiscordCommunity();
 const guild='111111111111111111',owner='222222222222222222',bot='333333333333333333',channel='444444444444444444',sourceId='555555555555555555',member='666666666666666666',role='777777777777777777',welcome='888888888888888888';
 await query("INSERT INTO discord_ticket_config(id,guild_id,panel_channel,owner_id,bot_id,updated_at) VALUES('main',$1,$2,$3,$4,'now')",[guild,channel,owner,bot]);
 const content='# 📜 Règles\n\nTexte **exact**, accents et @everyone.\n'+('💜 Ligne complète !\n'.repeat(280));
 assert.equal(channelKind('📜┃règles'),'rules');assert.equal(textChunks(content).join(''),content);assert(textChunks(content).every(x=>x.length<=3900));
 const original={id:sourceId,author:{id:owner},type:0,content,attachments:[]};let deleted=0,sent:any[]=[],counter=0,rolePermissions='0',roleWrites=0;
 const announcementRole='101010101010101010';let assignedRoles:string[]=[];
 const fake:DiscordApi=async<T>(path:string,method='GET',data:any=undefined)=>{
  if(path===`/channels/${channel}`)return {id:channel,guild_id:guild,name:'📜┃règles',permission_overwrites:[]} as T;
  if(path===`/channels/${channel}/permissions/${bot}`&&method==='PUT')return null as T;
  if(path===`/guilds/${guild}`)return {owner_id:owner} as T;
  if(path===`/guilds/${guild}?with_counts=true`)return {approximate_member_count:31} as T;
  if(path===`/guilds/${guild}/channels`)return [{id:channel,name:'📜┃règles',type:0},{id:welcome,name:'👋┃bienvenue',type:0}] as T;
  if(path===`/guilds/${guild}/roles`)return [{id:role,name:'Mises à jour Mentora',permissions:rolePermissions},{id:announcementRole,name:'Annonces Mentora',permissions:'0'}] as T;
  if(path===`/channels/${channel}/messages?limit=100`)return [original] as T;
  if(path===`/channels/${channel}/messages/${sourceId}`){if(method==='DELETE'){deleted++;return null as T;}return original as T;}
  if(method==='POST'&&path.endsWith('/messages')){const m={id:String(900000000000000000n+BigInt(++counter)),author:{id:bot},...data};sent.push(m);return m as T;}
  if(path.startsWith(`/channels/${channel}/messages/`))return sent.find(m=>m.id===path.split('/').at(-1)) as T;
  if(path===`/guilds/${guild}/members/${member}`)return {user:{id:member,username:'Test'},roles:[...assignedRoles],joined_at:'2026-11-18T11:00:00+00:00'} as T;
  if([role,announcementRole].some(id=>path===`/guilds/${guild}/members/${member}/roles/${id}`)){roleWrites++;const id=path.split('/').at(-1)!;assignedRoles=method==='PUT'?[...assignedRoles,id]:assignedRoles.filter(r=>r!==id);return null as T;}
  throw Error('Unexpected '+path);
 };
 await inspectChannel('rules',fake);assert.equal((await query('SELECT * FROM discord_reposts')).length,1);
 await assert.rejects(()=>deleteOriginal(sourceId,fake));assert.equal(deleted,0);
 await publishRepost(sourceId,fake);const count=sent.length;await publishRepost(sourceId,fake);assert.equal(sent.length,count);assert.equal(sent.map(m=>m.embeds.map((e:any)=>e.description||'').join('')).join(''),content);assert(sent.every(m=>m.allowed_mentions.parse.length===0));
 const saved=sent[0].embeds[1].description;sent[0].embeds[1].description='altéré';await assert.rejects(()=>deleteOriginal(sourceId,fake));assert.equal(deleted,0);sent[0].embeds[1].description=saved;
 await deleteOriginal(sourceId,fake);await deleteOriginal(sourceId,fake);assert.equal(deleted,1);
 assert.throws(()=>repostPayloads({...original,attachments:[{id:'x'}]},'rules'));
 process.env.DISCORD_TICKET_APPLICATION_ID='999999999999999999';
 await query("INSERT INTO discord_community_panels(kind,channel_id,message_id,state,details) VALUES('roles',$1,'panel','published',$2)",[channel,JSON.stringify({updates:role,announcements:announcementRole})]);
 const interaction={application_id:process.env.DISCORD_TICKET_APPLICATION_ID,guild_id:guild,channel_id:channel,message:{id:'panel'},member:{user:{id:member}},data:{custom_id:'mentora:role:updates'}};
 await toggleRole({...interaction,guild_id:'another'},fake);assert.equal(roleWrites,0);rolePermissions='8';await toggleRole(interaction,fake);assert.equal(roleWrites,0);rolePermissions='0';await toggleRole(interaction,fake);assert.equal(roleWrites,1);
 assert.deepEqual(assignedRoles,[role]);assert.equal(await toggleRole(interaction,fake),'Notification retirée.');assert.deepEqual(assignedRoles,[]);
 const announcementInteraction={...interaction,data:{custom_id:'mentora:role:announcements'}};assert.equal(await toggleRole(announcementInteraction,fake),'Notification activée.');assert.deepEqual(assignedRoles,[announcementRole]);assert.equal(await toggleRole(announcementInteraction,fake),'Notification retirée.');assert.deepEqual(assignedRoles,[]);
 const event={id:'a'.repeat(64),guild,user:member,joined:'2026-11-18T11:00:00+00:00'};
 await sendWelcome(event,fake);const after=sent.length;await sendWelcome(event,fake);assert.equal(sent.length,after);assert.equal((await query('SELECT state FROM discord_welcomes'))[0].state,'sent');
 await assert.rejects(()=>sendWelcome({...event,id:'b'.repeat(64),joined:'wrong'},fake));
 const inviterId='121212121212121212',t0=new Date('2026-11-18T12:00:00Z');let uses=4,joined:any[]=[{user:{id:member,username:'Test'},joined_at:'2026-11-18T11:00:00+00:00'}],invitesAllowed=true;
 const syncApi:DiscordApi=async<T>(path:string,method='GET',data:any=undefined)=>{
  if(path===`/guilds/${guild}/invites`){if(!invitesAllowed)throw new DiscordFailure(403);return [{code:'abc',uses,inviter:{id:inviterId}}] as T;}
  if(path===`/guilds/${guild}/members?limit=1000`)return joined as T;
  const one=joined.find(m=>path===`/guilds/${guild}/members/${m.user.id}`);if(one)return one as T;
  return fake<T>(path,method,data);
 };
 const at=(m:number)=>new Date(t0.getTime()+m*60000),quiet=sent.length;
 await syncWelcomes(syncApi,at(0));assert.equal(sent.length,quiet,'existing members are never greeted');
 uses=5;joined=[...joined,{user:{id:'131313131313131313',username:'lwy_x'},joined_at:'2026-11-18T12:01:00+00:00'}];
 assert('skipped' in await syncWelcomes(syncApi,at(0.5)));await syncWelcomes(syncApi,at(2));await syncWelcomes(syncApi,at(3));
 assert.equal(sent.length,quiet+1);const card=sent.at(-1).embeds[0];assert(card.description.includes(`Membre n°31 · invité par <@${inviterId}>`)&&card.description.includes('@lwy\\_x')&&card.thumbnail.url);assert.deepEqual(sent.at(-1).allowed_mentions,{parse:[]});
 invitesAllowed=false;joined=[...joined,{user:{id:'141414141414141414',username:'b'},joined_at:'2026-11-18T12:04:00+00:00'}];
 await syncWelcomes(syncApi,at(5));assert.equal(sent.length,quiet+2);assert(!sent.at(-1).embeds[0].description.includes('invité'));
 assert.equal(provenInviter({a:{uses:1,inviter:'x'}},{a:{uses:2,inviter:'x'},b:{uses:1,inviter:'y'}},2),'');
 console.log('PASS: welcome sync, proven inviter, no greeting of existing members.');
 console.log('PASS: exact texts, archive, verified deletion, idempotence, attachment protection, safe roles, welcome deduplication.');
}finally{const db=database();if(db instanceof DatabaseSync)db.close();process.chdir(cwd);await rm(dir,{recursive:true,force:true});}
