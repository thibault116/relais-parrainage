import {z} from "zod";
import {guard,json,user} from "@/lib/http";
import {canUseFeature} from "@/lib/beta";
import {query} from "@/lib/db";
import {giftNotices} from "@/lib/monetization/credit-gifts";
async function member(r:Request){const u=await user(r);return u&&await canUseFeature(u.id,"commerce")&&!(await query("SELECT user_id FROM profile_blocks WHERE user_id=$1",[u.id])).length?u:null;}
export async function GET(r:Request){const u=await member(r);if(!u)return json({error:"Connexion requise."},403);return json({notices:await giftNotices(u.id),bookmarks:[]});}
export async function POST(r:Request){const reject=await guard(r);if(reject)return reject;const u=await member(r);if(!u)return json({error:"Connexion requise."},403);
 const parsed=z.object({action:z.literal("read"),ids:z.array(z.string().max(100)).max(80)}).safeParse(await r.json().catch(()=>null));if(!parsed.success)return json({error:"Données invalides."},400);
 const allowed=new Set((await giftNotices(u.id)).map(n=>n.id));for(const id of parsed.data.ids)if(allowed.has(id))await query("INSERT INTO member_notice_reads(user_id,notice_id) VALUES($1,$2) ON CONFLICT(user_id,notice_id) DO NOTHING",[u.id,id]);return json({ok:true});
}
