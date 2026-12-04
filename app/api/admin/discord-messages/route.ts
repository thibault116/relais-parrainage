import {z} from 'zod';
import {user,json,guard} from '@/lib/http';
import {isCrmOwner} from '@/lib/crm';
import {composerInventory,listOutbox,runDueMessages,queueMessage,cancelMessage,sendNow,editSent,deleteSent,channelMessages,deleteBotMessage,editBotText,togglePin,replaceBotMessage,banners} from '@/lib/discord-community/composer';
export const runtime='nodejs';export const maxDuration=60;export const dynamic='force-dynamic';
// Owner account only: the Discord tab of the administration space.
const id=z.string().regex(/^\d{15,22}$/);
const card={content:z.string().max(4000),title:z.string().max(256).optional(),color:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),image:z.string().url().startsWith('https://').max(1000).optional(),banner:z.enum(banners).optional(),button:z.object({label:z.string().min(1).max(80),url:z.string().url().startsWith('https://').max(512)}).strict().optional()};
const input=z.discriminatedUnion('action',[
z.object({action:z.literal('send'),draft:z.object({channel:id,...card,role:id.optional(),pin:z.boolean().optional(),sendAt:z.string().datetime().optional()}).strict()}),
z.object({action:z.enum(['cancel','send-now','delete']),id:z.string().uuid()}),
z.object({action:z.literal('edit'),id:z.string().uuid(),change:z.object(card).strict()}),
z.object({action:z.literal('message-delete'),channel:id,message:id}),
z.object({action:z.literal('message-edit'),channel:id,message:id,content:z.string().min(1).max(2000)}),
z.object({action:z.literal('message-pin'),channel:id,message:id,pin:z.boolean()}),
z.object({action:z.literal('message-replace'),channel:id,message:id,draft:z.object(card).strict()}),
]);
const owner=async(r:Request)=>isCrmOwner(await user(r));
export async function GET(r:Request){
if(!await owner(r))return json({error:'Accès refusé.'},403);
try{
const channel=new URL(r.url).searchParams.get('channel');
if(channel)return json({messages:await channelMessages(id.parse(channel))});
await runDueMessages().catch(()=>0);
const [inventory,outbox]=await Promise.all([composerInventory(),listOutbox()]);
return json({...inventory,outbox});
}catch(e){return json({error:e instanceof z.ZodError?'Salon invalide.':(e as Error).message},400);}
}
export async function POST(r:Request){
if(!await owner(r))return json({error:'Accès refusé.'},403);
const denied=await guard(r);if(denied)return denied;
try{
const d=input.parse(await r.json());
if(d.action==='send'){const content=d.draft.content;if(!d.draft.title&&!d.draft.image&&!d.draft.banner&&content.length>2000)throw Error('2 000 caractères maximum sans carte.');return json({row:await queueMessage(d.draft)});}
if(d.action==='cancel'){await cancelMessage(d.id);return json({ok:true});}
if(d.action==='send-now')return json({row:await sendNow(d.id)});
if(d.action==='delete'){await deleteSent(d.id);return json({ok:true});}
if(d.action==='edit')return json({row:await editSent(d.id,d.change)});
if(d.action==='message-delete'){await deleteBotMessage(d.channel,d.message);return json({ok:true});}
if(d.action==='message-edit'){await editBotText(d.channel,d.message,d.content);return json({ok:true});}
if(d.action==='message-replace'){await replaceBotMessage(d.channel,d.message,d.draft);return json({ok:true});}
if(d.action==='message-pin'){await togglePin(d.channel,d.message,d.pin);return json({ok:true});}
return json({error:'Action inconnue.'},400);
}catch(e){return json({error:e instanceof z.ZodError?'Demande invalide.':(e as Error).message},400);}
}
