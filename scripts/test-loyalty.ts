// Programme de fidélité des parrains : règles de paliers, remise à la réservation, rémunération, compteur et accès.
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {query,database} from "../lib/db";
import {getAuth} from "../lib/auth";
import {getMigrations} from "better-auth/db/migration";
import {migrateMonetization,saveService,book,bookingAction,confirmService,entry,moneyTransaction,balance} from "../lib/monetization/store";
import {normalizeTiers,applyLoyalty,bestTier,nextTier,completedWith,saveProgram,LOYALTY_FOR_ALL_MENTORS} from "../lib/monetization/loyalty";
import {GET,PUT} from "../app/api/loyalty/route";
import {migratePush} from "../lib/push";
if(process.env.DATABASE_URL||process.env.VERCEL)throw Error("Tests isolés uniquement.");

// Règles pures
assert.deepEqual(normalizeTiers([{after:10,percent:15},{after:1,percent:5},{after:5,percent:10}],false),{tiers:[{after:1,percent:5},{after:5,percent:10},{after:10,percent:15}]});
assert.match((normalizeTiers([{after:2,percent:5},{after:2,percent:10}],false) as {error:string}).error,/Deux paliers/);
assert.match((normalizeTiers([{after:1,percent:10},{after:5,percent:10}],false) as {error:string}).error,/plus élevée/);
assert.match((normalizeTiers([{after:1,percent:100}],false) as {error:string}).error,/100 %/);
assert.ok("tiers" in normalizeTiers([{after:1,percent:100}],true));
const many=Array.from({length:300},(_,i)=>({after:i+1,percent:Math.min(100,i+1)})).filter(t=>t.percent<100);
{const n=normalizeTiers(many,false);assert.ok("tiers" in n);assert.equal(n.tiers.length,99,"aucune limite de produit sur le nombre de paliers");}
assert.deepEqual(applyLoyalty(30,{after:1,percent:5}),{baseCredits:30,percent:5,savedCredits:1,finalCredits:29,after:1},"économie arrondie à l'entier inférieur");
assert.equal(applyLoyalty(10,{after:1,percent:5}),null,"moins d'un crédit d'économie : pas de remise");
assert.equal(applyLoyalty(0,{after:1,percent:50}),null,"prestation gratuite : pas de remise");
assert.deepEqual(applyLoyalty(40,{after:1,percent:100}),{baseCredits:40,percent:100,savedCredits:40,finalCredits:0,after:1});
const tiers=[{after:1,percent:5},{after:3,percent:10},{after:5,percent:20}];
assert.equal(bestTier(tiers,0),null);assert.deepEqual(bestTier(tiers,4),{after:3,percent:10});assert.deepEqual(nextTier(tiers,4),{after:5,percent:20});
assert.equal(LOYALTY_FOR_ALL_MENTORS,false,"ouverture limitée au compte principal");

const cwd=process.cwd(),dir=await mkdtemp(join(tmpdir(),"mentora-loyalty-"));process.chdir(dir);
try{
 const auth=getAuth();await(await getMigrations(auth.options)).runMigrations();
 await query("CREATE TABLE IF NOT EXISTS moderators(user_id TEXT PRIMARY KEY,email TEXT)");
 await migrateMonetization();await migratePush();
 await query("CREATE TABLE IF NOT EXISTS profiles(id TEXT,user_id TEXT PRIMARY KEY,name TEXT,role TEXT)");
 await query("CREATE TABLE IF NOT EXISTS profile_blocks(user_id TEXT PRIMARY KEY)");
 await query("CREATE TABLE IF NOT EXISTS member_activity(user_id TEXT PRIMARY KEY,last_active_at TEXT NOT NULL)");
 async function account(email:string,role:string,moderator=false){const r=await auth.api.signUpEmail({body:{email,name:email.split("@")[0]!,password:"fixture-password-123456"},asResponse:true});const id=String((await r.json()).user.id);const cookie=r.headers.getSetCookie().map(c=>c.split(";")[0]).join("; ");if(moderator)await query("INSERT INTO moderators(user_id,email) VALUES($1,$2)",[id,email]);await query("INSERT INTO profiles(id,user_id,name,role) VALUES($1,$2,$3,$4)",[`p-${id}`,id,email.split("@")[0],role]);return {id,cookie,profile:`p-${id}`};}
 const owner=await account("thibault.cordiez@hotmail.com","mentor",true);
 const mentor2=await account("autre-parrain@example.test","mentor",true);
 const beginner=await account("debutant@example.test","beginner");
 const beginner2=await account("debutant2@example.test","beginner");
 const api="http://localhost:3000/api/loyalty";
 const put=(cookie:string,body:unknown)=>PUT(new Request(api,{method:"PUT",headers:{cookie,origin:"http://localhost:3000","Content-Type":"application/json"},body:JSON.stringify(body)}));
 const get=async(cookie:string,qs="")=>(await GET(new Request(api+qs,{headers:{cookie}}))).json();

 // Accès : seul le compte principal configure ; les autres parrains n'y ont pas encore accès.
 assert.deepEqual(await get(mentor2.cookie),{allowed:false,program:null});
 assert.equal((await put(mentor2.cookie,{enabled:true,tiers:[{after:1,percent:5}]})).status,403);
 assert.equal((await put(beginner.cookie,{enabled:true,tiers:[{after:1,percent:5}]})).status,403);
 assert.equal((await put(owner.cookie,{enabled:true,tiers:[{after:1,percent:5},{after:1,percent:8}]})).status,400,"doublon refusé");
 assert.equal((await put(owner.cookie,{enabled:true,tiers:[{after:2,percent:100}]})).status,400,"100 % sans confirmation refusé");
 assert.equal((await put(owner.cookie,{enabled:true,tiers:[]})).status,400,"activation sans palier refusée");
 const saved=await put(owner.cookie,{enabled:true,tiers:[{after:3,percent:10},{after:1,percent:5}]});
 assert.equal(saved.status,200);assert.deepEqual((await saved.json()).program.tiers,[{after:1,percent:5},{after:3,percent:10}],"paliers triés");
 assert.equal((await get(owner.cookie)).allowed,true);

 const service=String(await saveService(owner.id,{title:"Audit de boutique",description:"Analyse complète de ta boutique et plan d’action.",category:"Conseil",duration:30,calls:1,followup:"",availability:"Messages",credits:100,capacity:50,published:true}));
 const free=String(await saveService(owner.id,{title:"Appel découverte",description:"Un premier échange gratuit pour faire connaissance.",category:"Conseil",duration:15,calls:1,followup:"",availability:"Messages",credits:0,capacity:50,published:true}));
 await moneyTransaction(async q=>{await entry(q,beginner.id,1000,"fixture","loyalty-fixture-1");await entry(q,beginner2.id,1000,"fixture","loyalty-fixture-2");});
 const finish=async(b:string,buyer:string)=>{await bookingAction(owner.id,b,"accept");await bookingAction(owner.id,b,"complete");await confirmService(buyer,b,1,true);};
 const row=async(b:string)=>(await query("SELECT credits,payout_cents,snapshot,status FROM money_bookings WHERE id=$1",[b]))[0]!;

 // 1re réservation : aucun palier atteint, prix plein.
 const b1=String(await book(beginner.id,service,crypto.randomUUID(),"","À convenir",100));
 assert.equal(Number((await row(b1)).credits),100);assert.equal(Number((await row(b1)).payout_cents),160);
 // Une prestation non terminée ne compte pas.
 assert.equal(await completedWith(beginner.id,owner.id),0);
 await finish(b1,beginner.id);
 assert.equal(await completedWith(beginner.id,owner.id),1);
 // Annulée, refusée, gratuite : ne comptent pas.
 const cancelled=String(await book(beginner.id,service,crypto.randomUUID(),"","À convenir"));await bookingAction(beginner.id,cancelled,"cancel");
 const declined=String(await book(beginner.id,service,crypto.randomUUID(),"","À convenir"));await bookingAction(owner.id,declined,"decline","Indisponible cette semaine");
 const freeBooking=String(await book(beginner.id,free,crypto.randomUUID(),"","À convenir"));await finish(freeBooking,beginner.id);
 assert.equal(await completedWith(beginner.id,owner.id),1,"gratuite, annulée et refusée exclues");

 // Progression visible et devis serveur.
 const view=await get(beginner.cookie,`?service=${service}`);
 assert.deepEqual(view.viewer,{completed:1,current:{after:1,percent:5},next:{after:3,percent:10},remaining:2});
 assert.deepEqual(view.quote,{baseCredits:100,percent:5,savedCredits:5,finalCredits:95,after:1});
 assert.deepEqual((await get(beginner.cookie,`?profile=${owner.profile}`)).program.tiers,[{after:1,percent:5},{after:3,percent:10}]);

 // Prix attendu différent du prix serveur : refus, aucun débit.
 const before=await moneyTransaction(q=>balance(q,beginner.id));
 await assert.rejects(()=>book(beginner.id,service,crypto.randomUUID(),"","À convenir",100),/Le prix a changé/);
 assert.equal(await moneyTransaction(q=>balance(q,beginner.id)),before);

 // 2e réservation : -5 %, crédits débités et rémunération calculés sur le prix payé.
 const b2=String(await book(beginner.id,service,crypto.randomUUID(),"","À convenir",95));
 const r2=await row(b2);assert.equal(Number(r2.credits),95);assert.equal(Number(r2.payout_cents),152,"95 crédits × 1,6 centime");
 assert.deepEqual(JSON.parse(String(r2.snapshot)).loyalty,{baseCredits:100,percent:5,savedCredits:5,finalCredits:95,after:1});
 assert.equal(await moneyTransaction(q=>balance(q,beginner.id)),before-95);
 // Modifier le programme ne change pas une réservation existante.
 await saveProgram(owner.id,{enabled:true,tiers:[{after:1,percent:50}]});
 assert.equal(Number((await row(b2)).credits),95);assert.equal(Number((await row(b2)).payout_cents),152);
 await saveProgram(owner.id,{enabled:true,tiers:[{after:1,percent:5},{after:3,percent:10}]});
 await finish(b2,beginner.id);
 const b3=String(await book(beginner.id,service,crypto.randomUUID(),"","À convenir"));await finish(b3,beginner.id);
 assert.equal(await completedWith(beginner.id,owner.id),3);
 // Meilleur palier seulement : 10 %, jamais 5 % + 10 %.
 const b4=String(await book(beginner.id,service,crypto.randomUUID(),"","À convenir",90));
 assert.equal(Number((await row(b4)).credits),90);assert.equal(Number((await row(b4)).payout_cents),144);
 // Remboursement d'une prestation terminée : elle ne compte plus.
 await finish(b4,beginner.id);assert.equal(await completedWith(beginner.id,owner.id),4);
 await bookingAction(owner.id,b4,"refund");assert.equal((await row(b4)).status,"refunded");
 assert.equal(await completedWith(beginner.id,owner.id),3);

 // Progression propre à chaque duo : l'autre débutant part de zéro.
 assert.equal(await completedWith(beginner2.id,owner.id),0);
 const other=String(await book(beginner2.id,service,crypto.randomUUID(),"","À convenir",100));assert.equal(Number((await row(other)).credits),100);

 // Un autre parrain : progression séparée, et pas de remise tant que la fonctionnalité lui est fermée.
 await query("INSERT INTO loyalty_programs(owner_id,enabled,tiers,updated_at) VALUES($1,1,$2,$3)",[mentor2.id,JSON.stringify([{after:1,percent:50}]),new Date().toISOString()]);
 const service2=String(await saveService(mentor2.id,{title:"Sourcing fournisseurs",description:"Trouver des fournisseurs fiables pour ta boutique.",category:"Conseil",duration:30,calls:1,followup:"",availability:"Messages",credits:100,capacity:50,published:true}));
 assert.equal(await completedWith(beginner.id,mentor2.id),0);
 const m2=String(await book(beginner.id,service2,crypto.randomUUID(),"","À convenir",100));assert.equal(Number((await row(m2)).credits),100);
 assert.equal((await get(beginner.cookie,`?service=${service2}`)).program,null);

 // Désactivation : plus de remise ni d'affichage.
 await saveProgram(owner.id,{enabled:false,tiers:[{after:1,percent:5},{after:3,percent:10}]});
 assert.equal((await get(beginner.cookie,`?service=${service}`)).program,null);
 const off=String(await book(beginner.id,service,crypto.randomUUID(),"","À convenir",100));assert.equal(Number((await row(off)).credits),100);

 // Remise de 100 % confirmée : prestation gratuite mais qui compte comme prestation payante terminée.
 await saveProgram(owner.id,{enabled:true,tiers:[{after:1,percent:100}],confirmFull:true});
 const full=String(await book(beginner2.id,service,crypto.randomUUID(),"","À convenir",100));assert.equal(Number((await row(full)).credits),100,"beginner2 n'a encore rien terminé");
 await finish(other,beginner2.id);
 const zero=String(await book(beginner2.id,service,crypto.randomUUID(),"","À convenir",0));
 assert.equal(Number((await row(zero)).credits),0);assert.equal(Number((await row(zero)).payout_cents),0);
 await finish(zero,beginner2.id);assert.equal(await completedWith(beginner2.id,owner.id),2);
 console.log("PASS loyalty: tiers, discount, payout, counter, isolation, access");
}finally{
 const db=database();if("close"in db)db.close();process.chdir(cwd);await rm(dir,{recursive:true,force:true});
}
