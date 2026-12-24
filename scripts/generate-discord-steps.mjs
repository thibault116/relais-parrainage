// Step-by-step illustrations for the Discord "Mentora Mobile" channel (drawings, not screenshots).
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sharp=require(require.resolve('sharp',{paths:[require.resolve('next/package.json')]}));
const icon=(await sharp('public/icons/icon-192.png').png().toBuffer()).toString('base64');
const T=(x,y,s,t,o={})=>`<text x="${x}" y="${y}" font-family="Arial,sans-serif" font-size="${s}" font-weight="${o.w||400}" fill="${o.c||'#e9e1f5'}" text-anchor="${o.a||'start'}">${t}</text>`;
const R=(x,y,w,h,r,f,x2='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${x2}/>`;
const hot='stroke="#c58aff" stroke-width="4"';
const app=(x,y,s)=>`<clipPath id="i${x}-${y}">${R(x,y,s,s,s*.23,'#fff')}</clipPath><image x="${x}" y="${y}" width="${s}" height="${s}" clip-path="url(#i${x}-${y})" href="data:image/png;base64,${icon}"/>`;
const site=(y)=>app(24,y,34)+T(68,y+25,20,'mentora',{w:700})+R(24,y+58,190,16,8,'#efe7fb')+R(24,y+84,140,16,8,'#efe7fb')+R(24,y+120,222,10,5,'#4b4260')+R(24,y+140,180,10,5,'#4b4260')+R(24,y+172,222,40,12,'#7c3aed')+R(24,y+230,222,58,14,'#1c1529');
const share=(x,y,c)=>`<g transform="translate(${x} ${y})" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M-5 -4H-11V14H11V-4H5 M0 5V-16 M-6 -10 0 -16 6 -10"/></g>`;
const rows=(y,list)=>list.map(([t,on],i)=>R(20,y+i*54,230,44,12,on?'#4a2385':'#241b34',on?hot:'')+T(34,y+28+i*54,t.length>22?14.5:16,t,{w:on?700:400,c:on?'#fff':'#b9aecb'})).join('');
const screens={
'mobile-1-iphone':[
 [site(56)+R(16,400,186,44,22,'#241b34')+T(109,428,14,'mentora-resell.app',{a:'middle',c:'#cfc4e0'})+`<circle cx="230" cy="422" r="24" fill="#4a2385" ${hot}/>`+share(230,423,'#fff'),['Ouvre Mentora dans Safari,','puis touche Partager']],
 [R(8,120,254,342,24,'#150f20')+app(24,140,40)+T(76,166,17,'Mentora',{w:700})+rows(204,[['Copier'],['Ajouter aux favoris'],['Sur l’écran d’accueil',1],['Imprimer']]),['Choisis « Sur l’écran','d’accueil »']],
 [T(20,86,16,'Annuler',{c:'#a99bc0'})+R(160,60,92,42,21,'#7c3aed',hot)+T(206,87,17,'Ajouter',{w:700,a:'middle',c:'#fff'})+R(20,130,230,84,16,'#241b34')+app(34,146,52)+T(100,179,18,'Mentora',{w:700})+R(20,230,230,52,14,'#241b34')+T(34,262,15,'Ouvrir comme app')+R(196,243,42,26,13,'#7c3aed')+'<circle cx="225" cy="256" r="10" fill="#fff"/>',['Touche Ajouter :','c’est installé']]],
'mobile-2-android':[
 [R(14,46,196,40,20,'#241b34')+T(112,72,14,'mentora-resell.app',{a:'middle',c:'#cfc4e0'})+`<circle cx="236" cy="66" r="22" fill="#4a2385" ${hot}/>`+[55,66,77].map(y=>`<circle cx="236" cy="${y}" r="3.4" fill="#fff"/>`).join('')+site(108),['Ouvre Mentora dans','Chrome, puis touche ⋮']],
 [R(8,46,254,300,20,'#150f20')+rows(66,[['Nouvel onglet'],['Favoris'],['Ajouter à l’écran d’accueil',1],['Partager'],['Paramètres']]),['Choisis « Ajouter à','l’écran d’accueil »']],
 [site(56)+R(0,0,270,480,34,'#07050c','opacity=".72"')+R(16,150,238,190,24,'#2a203c')+T(34,186,18,'Installer l’application',{w:700})+app(34,204,48)+T(94,234,17,'Mentora')+R(136,280,102,42,21,'#7c3aed',hot)+T(187,307,17,'Installer',{w:700,a:'middle',c:'#fff'})+T(84,307,16,'Annuler',{a:'middle',c:'#a99bc0'}),['Touche Installer :','c’est prêt']]],
'mobile-3-notifications':[
 [app(24,52,30)+T(64,74,19,'Profil',{w:700})+rows(112,[['Général'],['Compte Discord'],['Sécurité'],['Notifications',1]]),['Dans Mentora, ouvre Profil,','puis Notifications']],
 [T(20,84,20,'Notifications',{w:700})+R(20,110,230,210,18,'#1c1529')+T(34,142,16,'Sur mes appareils',{w:700})+R(34,162,200,10,5,'#4b4260')+R(34,182,170,10,5,'#4b4260')+R(34,202,188,10,5,'#4b4260')+R(30,240,210,52,14,'#7c3aed',hot)+T(135,262,15,'Activer les',{w:700,a:'middle',c:'#fff'})+T(135,281,15,'notifications push',{w:700,a:'middle',c:'#fff'}),['Touche « Activer les','notifications push »']],
 [R(18,140,234,190,24,'#2a203c')+app(111,158,46)+T(135,232,15,'Mentora souhaite t’envoyer',{a:'middle',w:700})+T(135,252,15,'des notifications',{a:'middle',w:700})+R(28,274,102,42,21,'#3a2e50')+T(79,301,15,'Refuser',{a:'middle',c:'#cfc4e0'})+R(140,274,102,42,21,'#7c3aed',hot)+T(191,301,15,'Autoriser',{w:700,a:'middle',c:'#fff'}),['Touche Autoriser quand ton','téléphone le demande']]]};
for(const [name,list] of Object.entries(screens)){
const phones=list.map(([body,cap],i)=>{const x=85+i*380;return `<g transform="translate(${x} 44)"><rect x="-26" y="-20" width="322" height="520" rx="60" fill="#883af5" opacity=".2" filter="url(#b)"/><clipPath id="s${i}">${R(0,0,270,480,34,'#fff')}</clipPath>${R(-7,-7,284,494,41,'url(#m)')}<g clip-path="url(#s${i})">${R(0,0,270,480,34,'#0c0912')}${body}</g>${R(95,12,80,20,10,'#000')}</g><circle cx="${x+4}" cy="586" r="23" fill="#7c3aed"/>${T(x+4,595,25,i+1,{w:700,a:'middle',c:'#fff'})}${T(x+40,581,22,cap[0],{w:700})}${T(x+40,609,22,cap[1],{w:700})}`;}).join('');
const svg=`<svg width="1200" height="660" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="bg"><stop stop-color="#10081e"/><stop offset="1" stop-color="#07080f"/></linearGradient><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1dbff"/><stop offset=".28" stop-color="#b56bff"/><stop offset=".7" stop-color="#883af5"/><stop offset="1" stop-color="#5723b7"/></linearGradient><filter id="b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="26"/></filter></defs>${R(0,0,1200,660,24,'url(#bg)')}${phones}</svg>`;
await sharp(Buffer.from(svg)).png().toFile(`public/discord/tutos/${name}.png`);
}
