import assert from 'node:assert/strict';
import {rechargeOffers,checkoutOffer,packs} from '../lib/monetization/catalog';
import {allowedPurchase} from '../lib/monetization/access';
import {blackFridayDeadline,blackFridayRemaining} from '../lib/monetization/black-friday';
const offers=rechargeOffers.filter(p=>p.season==='black-friday');
assert.deepEqual(offers.map(p=>[p.purchasedCredits,p.bonusCredits,p.credits,p.cents]),[[500,300,800,999],[1000,500,1500,1999],[2100,900,3000,3999],[4870,1630,6500,8999]]);
const now=Date.parse('2026-11-27T23:59:00+01:00');assert.deepEqual(blackFridayRemaining(now),{days:7,hours:0,minutes:0,seconds:0,expired:false});
assert.equal(blackFridayDeadline,Date.parse('2026-12-04T22:59:00Z'));
assert.deepEqual(blackFridayRemaining(now+3600000),{days:6,hours:23,minutes:0,seconds:0,expired:false});assert.deepEqual(blackFridayRemaining(blackFridayDeadline+50000),{days:0,hours:0,minutes:0,seconds:0,expired:true});
for(const p of offers){assert(allowedPurchase(p.id,true,now));assert(allowedPurchase(p.id,false,now));assert(!allowedPurchase(p.id,true,blackFridayDeadline));assert(!allowedPurchase(p.id,false,blackFridayDeadline));assert.equal(checkoutOffer(p.id)?.credits,p.credits)}
assert.equal(checkoutOffer('credits-v3-black-friday-510')?.credits,510);assert.equal(checkoutOffer('credits-v3-black-friday-510')?.cents,890);assert(!allowedPurchase('credits-v3-black-friday-510',true,now));
assert.deepEqual(packs.map(p=>[p.credits,p.cents]),[[800,999],[1500,1999],[3000,3999],[6500,8999]]);
for(const p of rechargeOffers.filter(p=>p.season!=='black-friday'))for(const owner of [true,false])assert.equal(allowedPurchase(p.id,owner,now),owner&&p.season==='final');
console.log('PASS public Black Friday exact base/bonus/totals/prices, BF-only catalogue, legacy payment reconciliation, fixed Paris deadline, elapsed/reopened clock and expiry, server restrictions for every account.');
