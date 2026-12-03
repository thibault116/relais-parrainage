import type Stripe from 'stripe';
import {query} from './db';
import {stripeBilling,stripeModeMatches} from './stripe';
import {rechargeOffers} from './catalog';
const current=new Set(rechargeOffers.filter(p=>p.season==='black-friday'||p.season==='final').map(p=>p.id));
export async function retireOldCheckouts(provider:()=>Stripe=stripeBilling){
 const rows=await query("SELECT o.session_id,o.offer FROM money_orders o LEFT JOIN money_retired_checkouts r ON r.session_id=o.session_id WHERE o.session_id IS NOT NULL AND r.session_id IS NULL ORDER BY o.created_at");
 const old=rows.filter(r=>!current.has(String(r.offer)));let expired=0,checked=0;
 const stripe=old.length?provider():null;
 for(const row of old.slice(0,20)){
  const session=await stripe!.checkout.sessions.retrieve(String(row.session_id));
  if(!stripeModeMatches(session.livemode))throw Error('Mode de paiement inattendu.');
  // Preserve completed payments and their immutable order so delayed webhooks still credit them.
  if(session.status==='open'){
   if(session.payment_status==='paid')throw Error('Paiement en cours : vérifier la session avant expiration.');
   const result=await stripe!.checkout.sessions.expire(session.id);if(result.status!=='expired')throw Error('Expiration du lien non confirmée.');expired++;
  }
  await query("INSERT INTO money_retired_checkouts(session_id,state,checked_at) VALUES($1,$2,$3) ON CONFLICT(session_id) DO NOTHING",[session.id,String(session.status==='open'?'expired':session.status),new Date().toISOString()]);checked++;
 }
 return {expired,checked,remaining:Math.max(0,old.length-checked)};
}
