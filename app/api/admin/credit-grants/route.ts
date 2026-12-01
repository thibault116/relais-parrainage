import {guard,json,user} from "@/lib/http";
import {principalAccount} from "@/lib/monetization/access";
import {creditGiftLimit,giftRecipient,giftHistory,grantCredits,GiftError} from "@/lib/monetization/credit-gifts";
import {scheduleServicePush} from "@/lib/monetization/service-push";
export const runtime="nodejs";
export async function GET(r:Request){
 const u=await user(r);if(!u||!await principalAccount(u.id))return json({error:"Accès réservé à l’administrateur principal."},403);
 try{const params=new URL(r.url).searchParams,id=params.get("userId")||undefined,offset=Number(params.get("offset")||0);if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)return json({error:"Page invalide."},400);
 return json({member:id?await giftRecipient(id):null,max:creditGiftLimit(),history:await giftHistory(id,offset)});
 }catch(e){return json({error:e instanceof GiftError?e.message:"Chargement des crédits indisponible."},e instanceof GiftError?e.status:503);}
}
export async function POST(r:Request){
 const rejected=await guard(r);if(rejected)return rejected;
 const u=await user(r);if(!u||!await principalAccount(u.id))return json({error:"Accès réservé à l’administrateur principal."},403);
 try{const result=await grantCredits(u.id,await r.json());if(!result.replayed)scheduleServicePush();return json(result);}
 catch(e){return json({error:e instanceof GiftError?e.message:"Attribution impossible. Aucun ajout partiel n’a été effectué. Tu peux réessayer."},e instanceof GiftError?e.status:400);}
}
