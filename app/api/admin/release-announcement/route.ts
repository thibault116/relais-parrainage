import {retireOldCheckouts} from '@/lib/monetization/retire-checkouts';
import {user,json,guard} from '@/lib/http';
import {principalAccount} from '@/lib/monetization/access';
import {currentReleaseDelivery,currentReleasePayload,sendCurrentRelease,reviseCurrentRelease} from '@/lib/changelog/current-release';
import {announcementArrow} from '@/lib/changelog/emoji';
import {notificationRoles} from '@/lib/discord-community/notifications';
import {memberRelease} from '@/lib/member-release';
export const runtime='nodejs';export const maxDuration=60;
export async function GET(r:Request){const u=await user(r);if(!u||!await principalAccount(u.id))return json({error:'Accès refusé.'},403);try{return json({release:memberRelease.id,payload:currentReleasePayload((await notificationRoles()).updates,await announcementArrow()),delivery:await currentReleaseDelivery()});}catch{return json({error:'Prévisualisation Discord indisponible.'},503);}}
export async function POST(r:Request){const deny=await guard(r);if(deny)return deny;const u=await user(r);if(!u||!await principalAccount(u.id))return json({error:'Accès refusé.'},403);const body=await r.json().catch(()=>null);if(body?.action==='retire'&&body?.confirm===true){try{return json(await retireOldCheckouts());}catch(e){return json({error:(e as Error).message},400);}}if(body?.confirm!==true||body?.release!==memberRelease.id)return json({error:'Confirmation de la version requise.'},400);try{return json({messageId:body.action==="revise"?await reviseCurrentRelease():await sendCurrentRelease()});}catch(e){return json({error:(e as Error).message},400);}}
