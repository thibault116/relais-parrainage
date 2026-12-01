import {z} from 'zod';
import {memberGuides} from '../guides-catalog';
const short=z.string().trim().max(180),body=z.string().trim().max(10000),url=z.string().max(2000).refine(v=>{try{const u=new URL(v,'https://www.mentora-resell.app');return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&!/[\u0000-\u0020\\]/.test(v)&&!v.startsWith('//');}catch{return false;}},'Lien invalide.');
export const blockSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('takeaway'),title:short.default('À retenir'),body}),
 z.object({kind:z.literal('conclusion'),title:short.default('Pour conclure'),body}),
 z.object({kind:z.literal('faq'),title:short.default('Questions fréquentes'),items:z.array(z.object({question:short.min(1),answer:body.min(1)})).min(1).max(20)}),
 z.object({kind:z.literal('chart'),title:short.min(1),style:z.enum(['bar','line']),unit:z.string().max(30),items:z.array(z.object({label:z.string().trim().min(1).max(70),value:z.number().finite().min(-1e12).max(1e12)})).min(1).max(20)}),
 z.object({kind:z.literal('source'),title:short.min(1),body,url}),
 z.object({kind:z.literal('mentora'),title:short.min(1),body,label:short.min(1),url:url.refine(v=>v.startsWith('/')&&!v.startsWith('//'),'Choisis un lien interne Mentora.')}),
 z.object({kind:z.literal('guide'),slug:z.string().refine(v=>memberGuides.some(g=>g.slug===v),'Guide inconnu.')}),
 z.object({kind:z.literal('article'),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(160),title:short.min(1)}),
]);
export type BlogBlockData=z.infer<typeof blockSchema>;
export function initialBlock(kind:BlogBlockData['kind']):BlogBlockData{switch(kind){case 'takeaway':return {kind,title:'À retenir',body:''};case 'conclusion':return{kind,title:'Pour conclure',body:''};case 'faq':return{kind,title:'Questions fréquentes',items:[{question:'',answer:''}]};case 'chart':return{kind,title:'',style:'bar',unit:'',items:[{label:'',value:0},{label:'',value:0}]};case 'source':return{kind,title:'',body:'',url:''};case 'mentora':return{kind,title:'Progresser avec Mentora',body:'',label:'Découvrir les prestations',url:'/?mobile=marketplace#workspace'};case 'guide':return{kind,slug:memberGuides[0].slug};case 'article':return{kind,slug:'',title:''};}}
