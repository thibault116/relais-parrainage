import assert from 'node:assert/strict';
import webpush from 'web-push';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {getAuth} from '../lib/auth';
import {getMigrations} from 'better-auth/db/migration';
import {database,query as raw,migrateProfiles,migrateAccompaniments} from '../lib/db';
import {migrateMobileSpace} from '../lib/mobile-space';
import {migratePush,pushContent,stillRelevant,runPushWorker} from '../lib/push';
import {withMoneyMode} from '../lib/monetization/mode';
import {query} from '../lib/monetization/db';
import {balance,entry,migrateMonetization,saveService,book,bookingAction,confirmService} from '../lib/monetization/store';
import {grantCredits,giftNotices,creditGiftLimit,creditGiftKind} from '../lib/monetization/credit-gifts';
import {GET,POST} from '../app/api/admin/credit-grants/route';
import {GET as noticesGET,POST as noticesPOST} from '../app/api/credit-notices/route';
import {GET as summaryGET} from '../app/api/admin/monetization/summary/route';
if(process.env.DATABASE_URL||process.env.VERCEL)throw Error('Isolated local fixture only');
const dir=await mkdtemp(join(tmpdir(),'mentora-credit-gifts-')),cwd=process.cwd(),env={...process.env};process.chdir(dir);
try{
 const auth=getAuth();await(await getMigrations(auth.options)).runMigrations();await migrateProfiles();await migrateAccompaniments();await migrateMobileSpace();await migratePush();
 await raw('CREATE TABLE moderators(user_id TEXT PRIMARY KEY,email TEXT)');await raw('CREATE TABLE profile_blocks(user_id TEXT PRIMARY KEY)');await raw('CREATE TABLE member_activity(user_id TEXT PRIMARY KEY,last_active_at TEXT)');await raw('CREATE TABLE beta_preferences(user_id TEXT PRIMARY KEY,enabled INTEGER,updated_at TEXT)');
 await withMoneyMode('test',migrateMonetization);await withMoneyMode('live',migrateMonetization);
 async function member(email:string,role='beginner'){const r=await auth.api.signUpEmail({body:{email,name:'Fixture',password:'fixture-password-123456'},asResponse:true});const id=String((await r.json()).user.id);await raw("INSERT INTO profiles(id,user_id,discord,role,name,details,updated_at) VALUES($1,$2,$2,$3,'Fixture','{}',$4)",[crypto.randomUUID(),id,role,new Date().toISOString()]);return {id,email,cookie:r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};}
 const owner=await member('thibault.cordiez@hotmail.com','mentor'),buyer=await member('buyer@example.test'),mentor=await member('mentor@example.test','mentor'),mod=await member('moderator@example.test'),other=await member('other@example.test');
 for(const u of [owner,mod])await raw('INSERT INTO moderators VALUES($1,$2)',[u.id,u.email]);
 const base='http://localhost:3000',url=base+'/api/admin/credit-grants';
 const read=(u:typeof owner,path=url)=>new Request(path,{headers:{cookie:u.cookie}});
 const post=(u:typeof owner,body:unknown,path=url,origin=base)=>new Request(path,{method:'POST',headers:{cookie:u.cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)});
 const input={userId:buyer.id,credits:100,reason:'Concours',key:crypto.randomUUID()};
 await raw("INSERT INTO push_subscriptions(id,user_id,endpoint,p256dh,auth,label,created_at) VALUES('fixture-sub',$1,'https://fcm.googleapis.com/fake','fake','fake','fixture',$2)",[buyer.id,new Date().toISOString()]);
 await withMoneyMode('test',async()=>{
  const r=await POST(post(owner,input));assert.equal(r.status,200);assert.equal((await r.json()).member.balance,100);assert.equal(await balance(query,owner.id),0);
  const rows=await query('SELECT * FROM money_ledger WHERE owner_id=$1',[buyer.id]);assert.equal(rows.length,1);assert.equal(rows[0].kind,creditGiftKind);assert.equal(Number(rows[0].delta),100);
  assert.equal((await query('SELECT * FROM money_credit_grants WHERE owner_id=$1',[buyer.id]))[0].admin_id,owner.id);
  const notices=await giftNotices(buyer.id);assert.equal(notices.length,1);assert.match(notices[0].title,/100 crédits/);assert.match(notices[0].body,/Concours/);
  assert(!JSON.stringify(await(await noticesGET(read(buyer,base+'/api/credit-notices'))).json()).includes(owner.id));
  assert.equal((await giftNotices(other.id)).length,0);
  const [job]=await raw("SELECT * FROM push_outbox WHERE kind='credit_gift_test'");assert(job);assert(await stillRelevant(job));assert.match((await pushContent(job)).body,/100 crédits/);
  const retries=await Promise.all(Array.from({length:5},()=>POST(post(owner,input))));assert(retries.every(r=>r.status===200));assert.equal(await balance(query,buyer.id),100);assert.equal((await giftNotices(buyer.id)).length,1);assert.equal((await raw("SELECT * FROM push_outbox WHERE kind='credit_gift_test'")).length,1);
  const keys=webpush.generateVAPIDKeys();process.env.VAPID_PUBLIC_KEY=keys.publicKey;process.env.VAPID_PRIVATE_KEY=keys.privateKey;process.env.VAPID_SUBJECT='mailto:fixture@example.test';let deliveries=0;const originalSend=webpush.sendNotification;webpush.sendNotification=async()=>{deliveries++;return {statusCode:201,body:'',headers:{}};};
  try{assert.equal((await runPushWorker(input.key)).sent,1);assert.equal((await runPushWorker(input.key)).sent,0);assert.equal(deliveries,1);}finally{webpush.sendNotification=originalSend;delete process.env.VAPID_PUBLIC_KEY;delete process.env.VAPID_PRIVATE_KEY;delete process.env.VAPID_SUBJECT;}

  assert.equal((await POST(post(owner,{...input,credits:101}))).status,409);
  for(const credits of [0,-1,1.5,100001,Number.MAX_SAFE_INTEGER,'100',null])assert.equal((await POST(post(owner,{...input,key:crypto.randomUUID(),credits}))).status,400);
  for(const u of [buyer,mod]){assert.equal((await GET(read(u))).status,403);assert.equal((await POST(post(u,{...input,key:crypto.randomUUID()}))).status,403);}
  assert.equal((await POST(post(owner,{...input,key:crypto.randomUUID()},url,'https://evil.example'))).status,403);
  assert.equal((await POST(post(owner,{...input,userId:'missing',key:crypto.randomUUID()}))).status,404);
  await raw('INSERT INTO profile_blocks VALUES($1)',[other.id]);assert.equal((await POST(post(owner,{...input,userId:other.id,key:crypto.randomUUID()}))).status,404);await raw('DELETE FROM profile_blocks WHERE user_id=$1',[other.id]);
  assert.equal(await balance(query,buyer.id),100);
  await raw(`CREATE TRIGGER fail_gift_ledger BEFORE INSERT ON money_ledger WHEN NEW.owner_id='${other.id}' BEGIN SELECT RAISE(ABORT,'fixture failure'); END`);
  await assert.rejects(()=>grantCredits(owner.id,{...input,userId:other.id,key:crypto.randomUUID()}));assert.equal(await balance(query,other.id),0);assert.equal((await query('SELECT id FROM money_credit_grants WHERE owner_id=$1',[other.id])).length,0);await raw('DROP TRIGGER fail_gift_ledger');
  await Promise.all(Array.from({length:12},()=>grantCredits(owner.id,{...input,userId:other.id,credits:1,key:crypto.randomUUID()})));assert.equal(await balance(query,other.id),12);
  assert.equal(Number((await query('SELECT SUM(credits) AS n FROM money_credit_grants WHERE owner_id=$1',[other.id]))[0].n),12);
  process.env.MENTORA_CREDIT_GIFT_MAX='50';assert.equal(creditGiftLimit(),50);await assert.rejects(()=>grantCredits(owner.id,{...input,key:crypto.randomUUID()}));delete process.env.MENTORA_CREDIT_GIFT_MAX;
  const history=await(await GET(read(owner,url+'?userId='+buyer.id))).json();assert.equal(history.member.balance,100);assert.equal(history.history.length,1);
  const login=await auth.api.signInEmail({body:{email:buyer.email,password:'fixture-password-123456'},asResponse:true});const cookie=login.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ');const afterLogin=await noticesGET(new Request(base+'/api/credit-notices',{headers:{cookie}}));assert.equal((await afterLogin.json()).notices.length,1);assert.equal(await balance(query,buyer.id),100);
  await noticesPOST(post(buyer,{action:'read',ids:[notices[0].id]},base+'/api/credit-notices'));assert.equal((await giftNotices(buyer.id))[0].read,true);
  await noticesPOST(post(other,{action:'read',ids:[notices[0].id]},base+'/api/credit-notices'));assert.equal((await raw('SELECT * FROM member_notice_reads WHERE user_id=$1',[other.id])).length,0);
  // Purchased and gifted credits use the same ledger and the unchanged service payout rules.
  await entry(query,buyer.id,50,'pack','fixture-purchased');const service=await saveService(mentor.id,{title:'Audit fixture',description:'Conseils de test sans prestation réelle.',category:'Autre',duration:30,calls:0,followup:'',availability:'À convenir',credits:150,capacity:2,published:true});
  const booking=await book(buyer.id,service,crypto.randomUUID(),'','À convenir');assert.equal(await balance(query,buyer.id),0);await bookingAction(mentor.id,booking,'accept');await bookingAction(mentor.id,booking,'complete');await confirmService(buyer.id,booking,1,true);
  const [b]=await query('SELECT payout_cents,status FROM money_bookings WHERE id=$1',[booking]);assert.equal(Number(b.payout_cents),240);assert.equal(b.status,'completed');assert.equal((await query('SELECT * FROM money_payments')).length,0);assert.equal((await query('SELECT * FROM money_orders')).length,0);
 });
 await withMoneyMode('live',async()=>{assert.equal(await balance(query,buyer.id),0);await grantCredits(owner.id,{...input,credits:10,key:crypto.randomUUID()});assert.equal(await balance(query,buyer.id),10);assert.equal((await giftNotices(buyer.id)).length,1);});
 console.log('PASS isolated 100-credit gift, unified balance/ledger, audit, notification/push deduplication, reconnect/read persistence, authorization/CSRF, validation/configured limit, concurrent/retried grants, rollback, mixed paid/gifted service spending and unchanged two-party payout; test/live isolation. No external payment or real account credited.');
}finally{Object.assign(process.env,env);process.chdir(cwd);const db=database();if('close' in db)db.close();await rm(dir,{recursive:true,force:true});}
