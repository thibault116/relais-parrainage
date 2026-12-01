import {sleep} from 'workflow';
import {runNewsletterBatch} from './newsletter';
async function deliver(){
  'use step';
  return runNewsletterBatch();
}
export async function blogNewsletterDelivery(){
  'use workflow';
  for(let i=0;i<200;i++){
    const result=await deliver();
    if(!result.nextAt)return;
    await sleep(new Date(Math.max(Date.now()+2000,Date.parse(result.nextAt))));
  }
}
