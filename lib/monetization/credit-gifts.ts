import {z} from "zod";
import {principalAccount} from "./access";
import {balance,entry,lock,moneyTransaction} from "./store";
import {query} from "./db";
import {moneyMode} from "./mode";
export const creditGiftKind="Crédits offerts par Mentora";
export function creditGiftLimit(){
 const value=Number(process.env.MENTORA_CREDIT_GIFT_MAX||100000);
 if(!Number.isSafeInteger(value)||value<1||value>1000000)throw Error("Limite d’attribution mal configurée.");
 return value;
}
export const giftInput=()=>z.object({userId:z.string().min(1).max(200),credits:z.number().int().positive().max(creditGiftLimit()),reason:z.string().trim().max(200).default(""),key:z.uuid()}).strict();
export class GiftError extends Error{constructor(message:string,public status=400){super(message);}}
export async function giftRecipient(id:string,q:typeof query=query){
 const [member]=await q('SELECT u.id,COALESCE(p.name,u.name) AS name FROM "user" u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=$1 AND NOT EXISTS(SELECT 1 FROM profile_blocks b WHERE b.user_id=u.id)',[id]);
 if(!member)throw new GiftError("Compte introuvable ou indisponible.",404);
 return {id:String(member.id),name:String(member.name),balance:await balance(q,id)};
}
export async function grantCredits(adminId:string,input:unknown){
 if(!await principalAccount(adminId))throw new GiftError("Accès réservé à l’administrateur principal.",403);
 const parsed=giftInput().safeParse(input);
 if(!parsed.success)throw new GiftError(`Saisis un entier entre 1 et ${creditGiftLimit().toLocaleString("fr-FR")} crédits et un motif de 200 caractères maximum.`);
 const d=parsed.data;
 return moneyTransaction(async q=>{
  await lock(q,d.userId);
  const member=await giftRecipient(d.userId,q);
  const [previous]=await q("SELECT * FROM money_credit_grants WHERE id=$1",[d.key]);
  if(previous){
   if(previous.owner_id!==d.userId||previous.admin_id!==adminId||Number(previous.credits)!==d.credits||previous.reason!==d.reason)throw new GiftError("Cette confirmation a déjà été utilisée pour une autre attribution.",409);
   return {id:d.key,credits:d.credits,member,replayed:true};
  }
  if(!Number.isSafeInteger(member.balance+d.credits))throw new GiftError("Le solde maximal est dépassé.");
  const now=new Date().toISOString();
  await q("INSERT INTO money_credit_grants(id,owner_id,admin_id,credits,reason,created_at) VALUES($1,$2,$3,$4,$5,$6)",[d.key,d.userId,adminId,d.credits,d.reason,now]);
  if(!await entry(q,d.userId,d.credits,creditGiftKind,`credit-gift:${d.key}`))throw new GiftError("Cette attribution figure déjà dans le journal.",409);
  // The grant is also the durable notification event. All subscribed devices use stable outbox IDs.
  for(const sub of await q("SELECT id FROM push_subscriptions WHERE user_id=$1",[d.userId]))await q("INSERT INTO push_outbox(id,subscription_id,user_id,event_id,kind,url,created_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO NOTHING",[`credit-gift:${moneyMode()}:${d.key}:${sub.id}`,String(sub.id),d.userId,d.key,`credit_gift_${moneyMode()}`,"/?mobile=credits#profile",now]);
  return {id:d.key,credits:d.credits,member:{...member,balance:member.balance+d.credits},replayed:false};
 });
}
export async function giftHistory(userId?:string,offset=0){
 return query('SELECT g.id,g.owner_id,g.admin_id,g.credits,g.reason,g.created_at,COALESCE(p.name,u.name,\'Compte supprimé\') AS name FROM money_credit_grants g LEFT JOIN "user" u ON u.id=g.owner_id LEFT JOIN profiles p ON p.user_id=g.owner_id WHERE ($1=\'\' OR g.owner_id=$1) ORDER BY g.created_at DESC,g.id DESC LIMIT 50 OFFSET $2',[userId||"",offset]);
}
export const giftNotification=(credits:number,reason:string)=>({title:`🎁 Tu as reçu ${credits.toLocaleString("fr-FR")} crédits !`,body:`Mentora t’a offert ${credits.toLocaleString("fr-FR")} crédits. Ils sont disponibles dès maintenant pour réserver des prestations.${reason?` Motif : ${reason}`:""}`});
export async function giftNotices(userId:string){
 const rows=await query("SELECT g.id,g.credits,g.reason,g.created_at,r.notice_id FROM money_credit_grants g LEFT JOIN member_notice_reads r ON r.user_id=g.owner_id AND r.notice_id=('gift:' || g.id) WHERE g.owner_id=$1 ORDER BY g.created_at DESC,g.id DESC LIMIT 50",[userId]);
 return rows.map(g=>({id:`gift:${g.id}`,...giftNotification(Number(g.credits),String(g.reason)),date:String(g.created_at),destination:"credits",read:!!g.notice_id}));
}
