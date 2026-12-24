import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {query,database} from '../lib/db';
import {migrateDiscordTickets} from '../lib/discord-tickets/store';
import {migrateDiscordCommunity} from '../lib/discord-community/store';
import {composerInventory,messageBody,queueMessage,runDueMessages,cancelMessage,editSent,deleteSent,deleteBotMessage,editBotText,channelMessages,replaceBotMessage} from '../lib/discord-community/composer';
import {DiscordFailure,type DiscordApi} from '../lib/discord-tickets/client';
if(process.env.DATABASE_URL||process.env.VERCEL)throw Error('Isolated local test only');
const cwd=process.cwd(),dir=await mkdtemp(join(tmpdir(),'mentora-composer-'));process.chdir(dir);
try{
await migrateDiscordTickets();await migrateDiscordCommunity();
const guild='111111111111111111',bot='333333333333333333',general='444444444444444444',news='454545454545454545',voice='464646464646464646',cat='474747474747474747',role='777777777777777777',other='888888888888888888';
await query("INSERT INTO discord_ticket_config(id,guild_id,panel_channel,owner_id,bot_id,updated_at) VALUES('main',$1,$2,'222222222222222222',$3,'now')",[guild,general,bot]);
const posted:any[]=[];const edits:any[]=[];const deleted:string[]=[];let refuse=false,counter=0;
const fake:DiscordApi=async<T>(path:string,method='GET',data:any=undefined)=>{
if(path===`/guilds/${guild}/channels`)return [{id:cat,name:'Communauté',type:4,position:1},{id:news,name:'annonces',type:5,position:0,parent_id:cat},{id:general,name:'général',type:0,position:1,parent_id:cat},{id:voice,name:'vocal',type:2,position:2}] as T;
if(path===`/guilds/${guild}/roles`)return [{id:guild,name:'@everyone',position:0},{id:role,name:'Annonces Mentora',position:2},{id:'999999999999999999',name:'Bot',position:3,managed:true}] as T;
if(method==='POST'&&/^\/channels\/\d+\/messages$/.test(path)){if(refuse)throw new DiscordFailure(403);const m={id:String(900000000000000000n+BigInt(++counter)),author:{id:bot},...data};posted.push({path,...m});return m as T;}
if(method==='PUT'&&path.includes('/pins/'))return null as T;
if(method==='PATCH'){edits.push({path,...data});return {} as T;}
if(method==='DELETE'){deleted.push(path);return null as T;}
if(path===`/channels/${general}/messages?limit=100`)return [{id:'1',author:{id:bot,username:'Mentora'},content:'Salut',timestamp:'2026-12-04T10:00:00Z'},{id:'2',author:{id:other,username:'membre'},content:'Coucou',timestamp:'2026-12-04T09:00:00Z'}] as T;
const own=path.match(/^\/channels\/\d+\/messages\/(\d+)$/);if(own)return {id:own[1],author:{id:own[1].endsWith('2')?other:bot},embeds:[]} as T;
throw Error('Unexpected '+method+' '+path);
};
const inv=await composerInventory(fake);
assert.deepEqual(inv.channels.map(c=>c.name),['vocal','annonces','général'],'text, announcement and voice chats, in Discord order');assert.equal(inv.channels[0].voice,true);
assert.deepEqual(inv.roles.map(r=>r.id),[role],'@everyone and bot roles are never offered');
const plain=messageBody({channel:general,content:'@everyone salut'});assert.deepEqual(plain.allowed_mentions,{parse:[]},'nobody is pinged by default');
const pinged=messageBody({channel:general,content:'Nouveau',role});assert.equal(pinged.content,`<@&${role}> Nouveau`);assert.deepEqual(pinged.allowed_mentions,{parse:[],roles:[role]});
const card=messageBody({channel:general,content:'Texte',title:'Titre',color:'#00ff00'});assert.equal(card.embeds[0].color,0x00ff00);assert.equal(card.content,'');
const t0=new Date('2026-12-04T10:00:00Z');
const sent=await queueMessage({channel:general,content:'Bonjour',pin:true},fake,t0);assert.equal(sent.state,'sent');assert.equal(posted.length,1);assert(posted[0].enforce_nonce&&posted[0].nonce);
await assert.rejects(()=>queueMessage({channel:cat,content:'x'},fake,t0),/Salon introuvable/);
await assert.rejects(()=>queueMessage({channel:general,content:'x',role:guild},fake,t0),/Rôle refusé/);
const later=await queueMessage({channel:news,content:'Plus tard',sendAt:'2026-12-04T12:00:00Z'},fake,t0);assert.equal(later.state,'scheduled');assert.equal(posted.length,1);
assert.equal(await runDueMessages(fake,new Date('2026-12-04T11:59:00Z')),0);assert.equal(posted.length,1,'not before its time');
await runDueMessages(fake,new Date('2026-12-04T12:00:30Z'));assert.equal(posted.length,2);await runDueMessages(fake,new Date('2026-12-04T12:05:00Z'));assert.equal(posted.length,2,'sent once');
const cancelled=await queueMessage({channel:news,content:'Annulé',sendAt:'2026-12-05T08:00:00Z'},fake,t0);await cancelMessage(cancelled.id);await runDueMessages(fake,new Date('2026-12-06T00:00:00Z'));assert.equal(posted.length,2,'cancelled never leaves');
await assert.rejects(()=>cancelMessage(cancelled.id));
refuse=true;const refused=await queueMessage({channel:general,content:'Refusé'},fake,t0);assert.equal(refused.state,'failed');refuse=false;
const edited=await editSent(sent.id,{content:'Bonjour à tous'},fake);assert.equal(JSON.parse(edited.payload).content,'Bonjour à tous');assert.deepEqual(edits.at(-1).allowed_mentions,{parse:[]});
await deleteSent(sent.id,fake);assert.equal(deleted.length,1);assert.equal((await query("SELECT state FROM discord_outbox WHERE id=$1",[sent.id]))[0].state,'deleted');
await assert.rejects(()=>deleteBotMessage(general,'100000000000000002',fake),/Seuls les messages du bot/);assert.equal(deleted.length,1,'a member message is never deleted');
const live=await channelMessages(general,fake);assert.equal(live.length,2);assert(live[0].bot&&!live[1].bot);
await editBotText(general,'100000000000000001','Nouveau texte',fake);assert.equal(edits.at(-1).content,'Nouveau texte');
const banner=messageBody({channel:general,content:'Le lien',banner:'link',button:{label:'Ouvrir Mentora',url:'https://www.mentora-resell.app'}});
assert.equal(banner.embeds.length,2);assert(String(banner.embeds[0].image?.url).endsWith('/discord/link.png?v=2'));assert.equal(banner.embeds[1].description,'Le lien');assert('footer' in banner.embeds[1]);
assert.deepEqual(banner.components,[{type:1,components:[{type:2,style:5,label:'Ouvrir Mentora',url:'https://www.mentora-resell.app'}]}]);assert.deepEqual(banner.allowed_mentions,{parse:[]});
await assert.rejects(()=>queueMessage({channel:general,content:'x',banner:'../secret'},fake,t0),/Bannière inconnue/);
await replaceBotMessage(general,'100000000000000001',{content:'Nouveau',banner:'guide'},fake);assert.equal(edits.at(-1).embeds.length,2);assert.deepEqual(edits.at(-1).allowed_mentions,{parse:[]});
await assert.rejects(()=>replaceBotMessage(general,'100000000000000002',{content:'x'},fake),/Seuls les messages du bot/);
console.log('PASS: Discord composer — channels, inert mentions, scheduling once, cancel, refusal, edit, delete, bot-only management, Mentora cards with banner and button, in-place replacement.');
}finally{const db=database();if(db instanceof DatabaseSync)db.close();process.chdir(cwd);await rm(dir,{recursive:true,force:true});}
