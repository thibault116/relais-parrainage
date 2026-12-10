// @ts-nocheck
// Généré depuis la maquette validée de la page d’accueil (ne pas modifier à la main).
export function initHome(R, MH, ACT){
 const timers=[];let raf=0,dead=false;
 const on=(t,e,f,o)=>{t.addEventListener(e,f,o);timers.push(()=>t.removeEventListener(e,f,o));};

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// onde du vocal
// bandeau infini

// entrée du hero
requestAnimationFrame(()=>setTimeout(()=>MH.classList.add('ready'),60));

// nav : fond au défilement + onglets qui suivent les sections
const nav=R.getElementById('nav'), ind=R.querySelector('.tabs .ind');
const links=[...R.querySelectorAll('[data-s]')];
const ids=['accueil','comment','guides','faq','contact'];
function setActive(id){
 links.forEach(a=>a.classList.toggle('on',a.dataset.s===id));
 const a=R.querySelector('#tabs a[data-s="'+id+'"]');
 if(a){ind.style.width=a.offsetWidth+'px';ind.style.transform='translateX('+a.offsetLeft+'px)';}
 const m=R.querySelector('#mtabs a[data-s="'+id+'"]');if(m)m.scrollIntoView({inline:'nearest',block:'nearest'});
}
const phone=matchMedia('(max-width:900px)');let lastY=scrollY;
function spy(){
 nav.classList.toggle('scrolled',scrollY>10);
 const dy=scrollY-lastY;if(!phone.matches||scrollY<80)nav.classList.remove('hide');else if(dy>6)nav.classList.add('hide');else if(dy<-6)nav.classList.remove('hide');if(Math.abs(dy)>6||scrollY<80)lastY=scrollY;
 const y=scrollY+innerHeight*0.38; let cur='accueil';
 for(const id of ids){const s=R.getElementById(id);if(s&&s.getBoundingClientRect().top+scrollY<=y)cur=id;}
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-4)cur='contact';
 if(cur!==spy.last){spy.last=cur;setActive(cur);}
}
on(window,'scroll',spy,{passive:true});on(window,'resize',()=>{spy.last=null;spy()});
document.fonts.ready.then(()=>{spy.last=null;spy()});spy();

// apparition au défilement
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('vis');io.unobserve(e.target)}}),{threshold:.15,rootMargin:'0px 0px -8% 0px'});
R.querySelectorAll('.rv').forEach(el=>io.observe(el));

// lumière légère qui suit la souris (PC)
if(matchMedia('(hover:hover) and (pointer:fine)').matches){
 const sel='.step,.card,.rolec,.post,.cbox,.float,.discord,.li,.qa,.hvis,.phone,.hphone,.final,.shot,.ui,.app li';
 R.querySelectorAll(sel).forEach(el=>{el.classList.add('glow');if(!el.matches('.float,.hphone,.phone')&&getComputedStyle(el).position==='static')el.style.position='relative';if(getComputedStyle(el).borderStyle!=='none')el.classList.add('bd')});
 const spot=R.getElementById('spot');
 on(document,'pointerleave',()=>MH.classList.remove('lit'));
 on(window,'pointermove',e=>{
  MH.classList.add('lit');spot.style.setProperty('--sx',e.clientX+'px');spot.style.setProperty('--sy',e.clientY+'px');
  const g=e.target.closest&&e.target.closest('.glow');
  if(g){const r=g.getBoundingClientRect();g.style.setProperty('--gx',(e.clientX-r.left)+'px');g.style.setProperty('--gy',(e.clientY-r.top)+'px')}
 },{passive:true});
}

// carrousel 3D des prestations : rotation lente et continue, glisser pour le faire tourner
(function(){
 const ring=R.getElementById('ring'),cards=[...ring.children],n=cards.length,step=360/n;
 const dots=R.getElementById('cardots'),car=R.getElementById('car');
 let angle=0,radius=600,target=null,drag=null,hover=false,last=performance.now(),vel=0;
 const speed=reduce?0:7; // degrés par seconde
 cards.forEach((c,i)=>{const b=document.createElement('button');b.setAttribute('aria-label','Prestation '+(i+1));b.onclick=()=>goTo(i);dots.appendChild(b)});
 function layout(){const w=cards[0].offsetWidth;radius=Math.round((w/2)/Math.tan(Math.PI/n))+(innerWidth<900?60:150);
  cards.forEach((c,i)=>c.style.transform='rotateY('+(i*step)+'deg) translateZ('+radius+'px)')}
 function goTo(i){let d=i*step-angle;d=((d%360)+540)%360-180;target=angle+d}
 function render(){
  ring.style.transform='rotateX(-7deg) translateZ('+(-radius)+'px) rotateY('+(-angle)+'deg)';
  const pos=angle/step, a=((Math.round(pos)%n)+n)%n;
  cards.forEach((c,i)=>{let d=Math.abs(i-pos)%n;d=Math.min(d,n-d);
   c.style.opacity=d>4.2?0:Math.max(0,1-d*.17);c.style.filter=d<.5?'none':'brightness('+(1-Math.min(d,4)*.12)+')';
   c.classList.toggle('on',d<.5)});
  [...dots.children].forEach((b,i)=>b.classList.toggle('on',i===a));
 }
 function frame(t){const dt=Math.min(.05,(t-last)/1000);last=t;
  if(drag){}
  else if(target!==null){angle+=(target-angle)*Math.min(1,dt*6);if(Math.abs(target-angle)<.05){angle=target;target=null}}
  else{if(Math.abs(vel)>.5){angle+=vel*dt;vel*=Math.pow(.05,dt)}else{vel=0;angle+=speed*(hover?.35:1)*dt}}
  render();if(!dead)raf=requestAnimationFrame(frame)}
 R.getElementById('next').onclick=()=>goTo(Math.round(angle/step)+1);
 R.getElementById('prev').onclick=()=>goTo(Math.round(angle/step)-1);
 car.addEventListener('mouseenter',()=>hover=true);car.addEventListener('mouseleave',()=>hover=false);
 car.addEventListener('pointerdown',e=>{if(e.target.closest('.carbtn,.cardots'))return;drag={x:e.clientX,a:angle,t:performance.now(),lx:e.clientX};target=null;vel=0;car.setPointerCapture(e.pointerId)});
 car.addEventListener('pointermove',e=>{if(!drag)return;const now=performance.now();angle=drag.a-(e.clientX-drag.x)*.18;vel=-(e.clientX-drag.lx)*.18/Math.max(.001,(now-drag.t)/1000);drag.t=now;drag.lx=e.clientX});
 const end=()=>{if(!drag)return;drag=null;vel=Math.max(-300,Math.min(300,vel))};
 car.addEventListener('pointerup',end);car.addEventListener('pointercancel',end);
 let wheelT=0;car.addEventListener('wheel',e=>{const dx=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:(e.shiftKey?e.deltaY:0);if(!dx)return;e.preventDefault();target=null;angle+=dx*.12;vel=0;hover=true;clearTimeout(wheelT);wheelT=setTimeout(()=>{hover=car.matches(':hover')},400)},{passive:false});
 on(window,'resize',layout);layout();raf=requestAnimationFrame(frame);
})();

// FAQ en accordéon
R.querySelectorAll('.qa button').forEach(b=>b.addEventListener('click',()=>b.parentElement.classList.toggle('open')));

// capture Discord : surbrillance qui passe d'un salon à l'autre
const shot=R.getElementById('shot'),cursorEl=R.getElementById('cursor'),img=shot.querySelector('img');
let ch=0;function moveCursor(){const h=img.offsetHeight/5;cursorEl.style.height=(h-6)+'px';cursorEl.style.top=(img.offsetTop+ch*h+3)+'px';ch=(ch+1)%5}
img.addEventListener('load',moveCursor);if(img.complete)moveCursor();if(!reduce){const mc=setInterval(moveCursor,1600);timers.push(()=>clearInterval(mc));}



// démo : on choisit son rôle, puis la vraie app (données fictives) démarre avec le tutoriel du premier lancement
(function(){
 const pick=R.getElementById('dpick'),fr=R.getElementById('dframe'),lab=R.getElementById('drole'),chg=R.getElementById('dchange');
 if(!pick||!fr)return;
 const names={beginner:'Débutant',mentor:'Parrain'};
 pick.querySelectorAll('[data-role]').forEach(b=>b.addEventListener('click',()=>{const r=b.dataset.role;
  window.__mentoraDemoRole=r;window.__mentoraDemoTour={tourStep:0,tourState:'new'};
  fr.src='/?uiTab=home&mobile=home&demo='+r+'&v='+Date.now();pick.classList.add('gone');lab.textContent=names[r];chg.hidden=false;}));
 chg.addEventListener('click',()=>{pick.classList.remove('gone');chg.hidden=true;lab.textContent='choisis ton rôle';fr.src='about:blank';});
})();
// déroulé : bascule Débutant / Parrain
(function(){
 const seg=R.getElementById('seg');if(!seg)return;const ind=seg.querySelector('i'),btns=[...seg.querySelectorAll('button')];
 const place=b=>{ind.style.width=b.offsetWidth+'px';ind.style.transform='translateX('+b.offsetLeft+'px)';};
 const set=r=>{btns.forEach(b=>b.classList.toggle('on',b.dataset.r===r));place(btns.find(b=>b.dataset.r===r));
  R.querySelectorAll('.flow,.fc').forEach(el=>el.classList.toggle('on',el.dataset.r===r));};
 btns.forEach(b=>b.addEventListener('click',()=>set(b.dataset.r)));
 requestAnimationFrame(()=>place(btns[0]));setTimeout(()=>place(btns.find(b=>b.classList.contains('on'))),400);
 if(typeof on==='function')on(window,'resize',()=>place(btns.find(b=>b.classList.contains('on'))));else addEventListener('resize',()=>place(btns.find(b=>b.classList.contains('on'))));
})();
// effets de souris à tester (PC) : 0 actuel · 1 lettres · 2 essaim · 3 profondeur · 4 glow · 5 ghost · 6 splash · 7 combo
(function(){
 const bar=R.getElementById('fxbar');if(!bar||!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
 const ON=(t,e,f,o)=>{if(typeof on==='function')on(t,e,f,o);else t.addEventListener(e,f,o);};
 const alive=()=>typeof dead==='undefined'||!dead;
 const M=R.querySelector('main').parentNode,spotEl=R.getElementById('spot');
 const cv=R.getElementById('fxcv'),ctx=cv.getContext('2d'),aur=[...R.getElementById('fxaur').children];
 let fx=0;try{fx=+localStorage.getItem('mentora-fx2')||0}catch(e){}
 let W=0,H=0,dpr=1,mx=-999,my=-999,inside=false,loop=0,moved=false,px=0,py=0,ax=0,ay=0,bx=0,by=0;
 function size(){dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
 size();ON(window,'resize',size);
 // 1 · Lettres : découpe les titres en lettres (une seule fois)
 let heads=null;const lit=new Set();
 function split(){if(heads)return;heads=[...R.querySelectorAll('h1,h2,.rtop h3,.flowh h3,.final h2,.dpick h3')];
  heads.forEach(h=>{const w=document.createTreeWalker(h,NodeFilter.SHOW_TEXT),nodes=[];while(w.nextNode())nodes.push(w.currentNode);
   nodes.forEach(n=>{const par=n.parentElement;if(!n.textContent.trim()||/text/.test(getComputedStyle(par).webkitBackgroundClip||getComputedStyle(par).backgroundClip||''))return;
    const frag=document.createDocumentFragment();n.textContent.split(/(\s+)/).forEach(part=>{if(!part)return;if(/^\s+$/.test(part)){frag.appendChild(document.createTextNode(part));return;}
     const wd=document.createElement('span');wd.className='fxw';[...part].forEach(ch=>{const c=document.createElement('span');c.className='fxc';c.textContent=ch;wd.appendChild(c);});frag.appendChild(wd);});
    par.replaceChild(frag,n);});});}
 function letters(){const R=170,now=new Set();
  for(const h of heads){const r=h.getBoundingClientRect();if(r.bottom<my-R||r.top>my+R||r.right<mx-R||r.left>mx+R)continue;
   for(const c of h.querySelectorAll('.fxc')){const q=c.getBoundingClientRect(),dx=q.left+q.width/2-mx,dy=q.top+q.height/2-my,d=Math.hypot(dx,dy);if(d>R)continue;
    const k=1-d/R,e=k*k;now.add(c);c.style.transform='translate('+(-dx/d*e*6||0)+'px,'+(-e*14)+'px) scale('+(1+e*.35)+') rotate('+(dx/R*e*-10)+'deg)';
    c.style.color='hsl(278,'+(60+e*35)+'%,'+(92-e*24)+'%)';c.style.textShadow='0 0 '+(e*22)+'px rgba(183,92,248,'+(e*.9)+')';}}
  lit.forEach(c=>{if(!now.has(c)){c.style.transform=c.style.color=c.style.textShadow='';lit.delete(c);}});now.forEach(c=>lit.add(c));}
 function clearLetters(){lit.forEach(c=>{c.style.transform=c.style.color=c.style.textShadow='';});lit.clear();}
 // 2 · Essaim : des particules flottent et se mettent en orbite autour du curseur
 const parts=[];function seed(){parts.length=0;for(let i=0;i<90;i++)parts.push({x:Math.random()*W,y:Math.random()*H,vx:0,vy:0,r:40+(i%6)*16+Math.random()*8,dir:i%2?1:-1,s:1+Math.random()*1.8,h:268+Math.random()*50,ph:Math.random()*6.28});}
 function swarm(t){ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation='lighter';
  for(const p of parts){const dx=mx-p.x,dy=my-p.y,d=Math.hypot(dx,dy)||1;
   if(inside&&d<340){const pull=(d-p.r)*.0016,nx=dx/d,ny=dy/d;p.vx+=nx*pull*Math.min(d,200)*.05+(-ny*p.dir)*.32;p.vy+=ny*pull*Math.min(d,200)*.05+(nx*p.dir)*.32;}
   else{p.vx+=Math.cos(t*.0004+p.ph)*.012;p.vy+=Math.sin(t*.0005+p.ph*1.3)*.012-.004;}
   p.vx*=.94;p.vy*=.94;p.x+=p.vx;p.y+=p.vy;if(p.x<-20)p.x=W+20;if(p.x>W+20)p.x=-20;if(p.y<-20)p.y=H+20;if(p.y>H+20)p.y=-20;
   const sp=Math.min(1,Math.hypot(p.vx,p.vy)/5),near=inside?Math.max(0,1-d/340):0,al=.25+near*.7;
   ctx.strokeStyle='hsla('+p.h+',95%,72%,'+al+')';ctx.lineWidth=p.s;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*(2+sp*4),p.y-p.vy*(2+sp*4));ctx.stroke();
   ctx.fillStyle='hsla('+p.h+',100%,85%,'+al+')';ctx.beginPath();ctx.arc(p.x,p.y,p.s*(.8+near*.8),0,7);ctx.fill();}
  ctx.globalCompositeOperation='source-over';}
 // 7 · Combo : Magnet (les boutons sont attirés par la souris) + Spotlight Card (une lumière suit la souris sur les cartes) ; le Glow vient de la page React
 const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
 let mags=null,cards=null,pressed=false,flare=0,lastT=0;
 function falloff(col,soft){const core=(1-soft)**1.5*.85,stop=(a,at)=>'color-mix(in srgb, '+col+' '+(a*100).toFixed(2)+'%, transparent) '+(at*100).toFixed(2)+'%',l=[stop(1,0)];
  for(let i=0;i<=14;i++){const t=core+(1-core)*i/14,g=(t-core)/(1-core),sm=1-g*g*(3-2*g),gl=Math.exp(-4.6*g*g)*(1-g**6);l.push(stop(sm+(gl-sm)*soft,t));}return l.join(', ');}
 const FILL=falloff('#b75cf8',.7),EDGE=falloff('#d9b8ff',1);
 function comboInit(){
  if(!mags)mags=[...R.querySelectorAll('.btn,.seg button,.dpick button')].filter(el=>!el.closest('.fxbar')).map(el=>({el,x:0,y:0,vx:0,vy:0}));
  if(!cards)cards=[...R.querySelectorAll('.rolec,.cbox,.li,.final')].map(el=>{el.classList.add('fxsp');const l=document.createElement('i'),e=document.createElement('i');l.className='spl';e.className='spe';el.append(l,e);return{el,l,e,x:0,y:0,p:0};});}
 function comboOff(){if(mags)mags.forEach(m=>{m.x=m.y=m.vx=m.vy=0;m.el.style.translate='';});if(cards)cards.forEach(c=>{c.p=0;c.l.style.opacity=c.e.style.opacity='0';});}
 function combo(t){const dt=lastT?Math.min(1/30,(t-lastT)/1000):1/60;lastT=t;
  // Magnet : seul le bouton le plus proche (à moins de 100 px) est attiré, avec un ressort
  const PAD=100,STR=2,MAX=26,K=170,D=16;let own=null,best=1e9,bc=1e9;
  if(inside)for(const m of mags){const r=m.el.getBoundingClientRect();if(!r.width)continue;const cx=r.left-m.x+r.width/2,cy=r.top-m.y+r.height/2,dx=mx-cx,dy=my-cy;
   const out=Math.hypot(Math.max(0,Math.abs(dx)-r.width/2),Math.max(0,Math.abs(dy)-r.height/2));m.dx=dx;m.dy=dy;m.out=out;
   if(out<=PAD){const cd=Math.hypot(dx,dy);if(out<best||(out===best&&cd<bc)){own=m;best=out;bc=cd;}}}
  for(const m of mags){let tx=0,ty=0;if(m===own){const pull=1-ss(PAD*.5,PAD,m.out);tx=m.dx/STR*pull;ty=m.dy/STR*pull;const l=Math.hypot(tx,ty);if(l>MAX){tx*=MAX/l;ty*=MAX/l;}}
   if(!tx&&!ty&&!m.x&&!m.y&&!m.vx&&!m.vy)continue;const n=Math.ceil(dt*120),h=dt/n;
   for(let i=0;i<n;i++){m.vx+=(K*(tx-m.x)-D*m.vx)*h;m.vy+=(K*(ty-m.y)-D*m.vy)*h;m.x+=m.vx*h;m.y+=m.vy*h;}
   if(Math.abs(tx-m.x)<.05&&Math.abs(ty-m.y)<.05&&Math.abs(m.vx)<.05&&Math.abs(m.vy)<.05){m.x=tx;m.y=ty;m.vx=m.vy=0;}
   m.el.style.translate=(m.x||m.y)?m.x.toFixed(2)+'px '+m.y.toFixed(2)+'px':'';}
  // Spotlight Card : la lumière suit la souris dans la carte et s'allume dès 80 px autour
  flare+=((pressed?1:0)-flare)*(1-Math.exp(-dt/(pressed?.05:.28)));
  const fol=1-Math.exp(-dt/(.015+.3*.22));
  for(const c of cards){const r=c.el.getBoundingClientRect();if(r.bottom<-200||r.top>H+200){if(c.p){c.p=0;c.l.style.opacity=c.e.style.opacity='0';}continue;}
   const tx=mx-r.left,ty=my-r.top;let tg=0;if(inside){const gap=Math.hypot(Math.max(0,-tx,tx-r.width),Math.max(0,-ty,ty-r.height));tg=gap===0?1:Math.max(0,1-gap/80)**2;}
   if(c.p<.02&&tg>0){c.x=tx;c.y=ty;}c.x+=(tx-c.x)*fol;c.y+=(ty-c.y)*fol;c.p+=(tg-c.p)*(1-Math.exp(-dt/(tg>c.p?.1:.32)));if(c.p<.002&&!tg)c.p=0;
   if(!c.p&&c.l.style.opacity==='0')continue;const sz=260*(1+.2*flare),bo=1+.7*flare;
   c.l.style.background='radial-gradient(circle '+sz.toFixed(1)+'px at '+c.x.toFixed(1)+'px '+c.y.toFixed(1)+'px, '+FILL+')';
   c.e.style.background='radial-gradient(circle '+(sz*.6).toFixed(1)+'px at '+c.x.toFixed(1)+'px '+c.y.toFixed(1)+'px, '+EDGE+')';
   c.l.style.opacity=String(Math.min(1,c.p*.2*bo));c.e.style.opacity=String(Math.min(1,c.p*.75*bo));}}
 ON(window,'pointerdown',()=>{pressed=true;},{passive:true});ON(window,'pointerup',()=>{pressed=false;},{passive:true});
 function set(n){fx=n;try{localStorage.setItem('mentora-fx2',n)}catch(e){}
  bar.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.fx===n));
  [1,2,3,7].forEach(i=>M.classList.toggle('fx'+i,i===n));spotEl.style.display=n?'none':'';cv.style.display=n===2?'block':'none';
  clearLetters();if(n===1)split();if(n===2)seed();ctx.clearRect(0,0,W,H);M.style.removeProperty('--px');M.style.removeProperty('--py');
  if(n===7)comboInit();else comboOff();lastT=0;
  // 4 Glow · 5 Ghost · 6 Splash (et le Glow du combo) sont dessinés par la page React, hors du shadow root
  try{window.dispatchEvent(new CustomEvent('mentora-fx',{detail:n}))}catch(e){}
  if(n&&!loop)loop=requestAnimationFrame(frame);}
 bar.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>set(+b.dataset.fx)));
 ON(window,'pointermove',e=>{if(mx<-900){ax=bx=e.clientX;ay=by=e.clientY;}mx=e.clientX;my=e.clientY;inside=true;moved=true;},{passive:true});
 ON(window,'scroll',()=>{moved=true;},{passive:true});
 ON(document,'pointerleave',()=>{inside=false;clearLetters();});
 const fr=R.getElementById('dframe');if(fr)ON(fr,'pointerenter',()=>{inside=false;clearLetters();});
 ON(window,'pointerdown',e=>{if(fx!==2)return;for(const p of parts){const dx=p.x-e.clientX,dy=p.y-e.clientY,d=Math.hypot(dx,dy)||1;if(d<380){const f=(1-d/380)*18;p.vx+=dx/d*f;p.vy+=dy/d*f;}}});
 function frame(t){loop=0;if(!alive()||!fx||(fx>=4&&fx<=6)){ctx.clearRect(0,0,W,H);return;}
  if(fx===7)combo(t||0);
  if(fx===1&&moved){moved=false;if(inside)letters();}
  if(fx===2)swarm(t||0);
  if(fx===3){const tx=inside?(mx/W-.5)*2:0,ty=inside?(my/H-.5)*2:0;px+=(tx-px)*.08;py+=(ty-py)*.08;M.style.setProperty('--px',px.toFixed(4));M.style.setProperty('--py',py.toFixed(4));
   ax+=(mx-ax)*.07;ay+=(my-ay)*.07;bx+=(mx-bx)*.03;by+=(my-by)*.03;aur[0].style.transform='translate('+ax+'px,'+ay+'px)';aur[1].style.transform='translate('+(W-bx)+'px,'+(H-by)+'px)';}
  loop=requestAnimationFrame(frame);}
 set(fx>=0&&fx<=7?fx:0);
})();

// ScrollExpand (React Bits, réécrit sans React) : le cadre s'agrandit jusqu'au plein écran pendant qu'on défile
(function(){
 const root=R.getElementById('sx');if(!root)return;
 const track=root.querySelector('.sxtrack'),stage=root.querySelector('.sxstage'),frame=root.querySelector('.sxframe'),media=root.querySelector('.sxmedia'),
  title=root.querySelector('.sxtitle'),over=root.querySelector('.sxover'),scrim=root.querySelector('.sxscrim'),hint=root.querySelector('.sxhint');
 const ON=(t,e,f,o)=>{if(typeof on==='function')on(t,e,f,o);else t.addEventListener(e,f,o);};
 const alive=()=>typeof dead==='undefined'||!dead;
 const clamp=(v,a,b)=>v<a?a:v>b?b:v,sst=(a,b,x)=>{const t=clamp((x-a)/(b-a||1e-6),0,1);return t*t*(3-2*t);};
 const mob=()=>innerWidth<=900,c={startRadius:24,endRadius:0,mediaZoom:1.35,scrollDistance:1.2,holdDistance:.35,smoothing:.1,overlayScrim:.85};
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let raf=0,cur=0,tgt=0,H=0,running=false;
 function apply(p){const e=sst(0,1,p),sw=mob()?80:42,sh=mob()?46:58;
  const w=sw+(100-sw)*e,h=sh+(100-sh)*e,ix=Math.max(0,(100-w)/2),iy=Math.max(0,(100-h)/2),r=c.startRadius+(c.endRadius-c.startRadius)*e;
  frame.style.clipPath='inset('+iy+'% '+ix+'% '+iy+'% '+ix+'% round '+r+'px)';
  media.style.transform='scale('+(c.mediaZoom+(1-c.mediaZoom)*e)+')';
  scrim.style.opacity=String(.25+(c.overlayScrim-.25)*e);
  const out=sst(.4,.88,p);title.style.opacity=String(1-out);title.style.transform='translate3d(0,'+(-28*out)+'px,0) scale('+(1+.06*out)+')';
  const gone=sst(0,.12,p);hint.style.opacity=String(1-gone);hint.style.transform='translate3d(0,'+(8*gone)+'px,0)';
  const inn=sst(.68,1,p);over.style.opacity=String(inn);over.style.transform='translate3d(0,'+(18*(1-inn))+'px,0)';over.classList.toggle('sxon',inn>.6);}
 function measure(){H=innerHeight;if(H<=0)return;stage.style.height=H+'px';track.style.height=H*(1+c.scrollDistance+c.holdDistance)+'px';
  stage.style.setProperty('--sxt',clamp((root.clientWidth||H)*.062,30,80)+'px');}
 function read(){const top=track.getBoundingClientRect().top;return clamp(-top/(H*c.scrollDistance),0,1);}
 function tick(){if(!alive())return;const k=1-Math.exp(-1/(60*c.smoothing));cur+=(tgt-cur)*k;if(Math.abs(tgt-cur)<.0004){cur=tgt;running=false;}apply(cur);raf=running?requestAnimationFrame(tick):0;}
 function onScroll(){tgt=read();if(reduce){cur=tgt;apply(cur);return;}if(!running){running=true;if(!raf)raf=requestAnimationFrame(tick);}}
 function onResize(){measure();tgt=cur=read();apply(cur);}
 measure();tgt=cur=read();apply(cur);
 ON(window,'scroll',onScroll,{passive:true});ON(window,'resize',onResize);
})();
// StarBorder (React Bits, réécrit sans React) : une étoile fait le tour du bouton, un tour rapide au survol, une onde au clic
(function(){
 R.querySelectorAll('.ctas.d2 .btn,.final .ctas .btn.p').forEach(b=>b.classList.add('sbx'));
 const els=R.querySelectorAll('.sbx');if(!els.length)return;
 const ON=(t,e,f,o)=>{if(typeof on==='function')on(t,e,f,o);else t.addEventListener(e,f,o);};
 const alive=()=>typeof dead==='undefined'||!dead;
 const BLEED=48,LAP=.9,TAU=Math.PI*2,WHITE=[255,255,255];
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),wrap=(v,t)=>((v%t)+t)%t,ease=t=>t<.5?4*t*t*t:1-(2-2*t)**3/2;
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
 const rgba=(c,a)=>'rgba('+Math.round(c[0])+', '+Math.round(c[1])+', '+Math.round(c[2])+', '+clamp(a,0,1).toFixed(3)+')';
 const hex=h=>{const n=parseInt(h.slice(1,7),16);return[(n>>16)&255,(n>>8)&255,n&255];};
 function outline(w,h,rad){const r=Math.max(0,Math.min(rad,w/2,h/2)),arc=Math.PI*r/2,ac=Math.max(0,w-2*r),dn=Math.max(0,h-2*r);
  const seg=[{length:ac,x:r,y:0,dx:1,dy:0,angle:null},{length:arc,x:w-r,y:r,dx:0,dy:0,angle:-Math.PI/2},{length:dn,x:w,y:r,dx:0,dy:1,angle:null},{length:arc,x:w-r,y:h-r,dx:0,dy:0,angle:0},
   {length:ac,x:w-r,y:h,dx:-1,dy:0,angle:null},{length:arc,x:r,y:h-r,dx:0,dy:0,angle:Math.PI/2},{length:dn,x:0,y:h-r,dx:0,dy:-1,angle:null},{length:arc,x:r,y:r,dx:0,dy:0,angle:Math.PI}];
  return{r,segments:seg,total:Math.max(1,seg.reduce((a,b)=>a+b.length,0))};}
 function pointAt(sh,d,pt){let s=wrap(d,sh.total);for(const g of sh.segments){if(g.length>0&&s<=g.length){if(g.angle===null){pt.x=g.x+g.dx*s;pt.y=g.y+g.dy*s;pt.nx=g.dy;pt.ny=-g.dx;}
   else{const a=g.angle+s/sh.r;pt.nx=Math.cos(a);pt.ny=Math.sin(a);pt.x=g.x+pt.nx*sh.r;pt.y=g.y+pt.ny*sh.r;}return pt;}s-=g.length;}return pt;}
 function project(sh,px,py){let best=Infinity,found=0,off=0;sh.segments.forEach(g=>{if(g.length>0){let s=0,x=0,y=0;
   if(g.angle===null){s=clamp((px-g.x)*g.dx+(py-g.y)*g.dy,0,g.length);x=g.x+g.dx*s;y=g.y+g.dy*s;}
   else{let a=wrap(Math.atan2(py-g.y,px-g.x)-g.angle,TAU);if(a>Math.PI/2)a=a>Math.PI*1.25?0:Math.PI/2;s=a*sh.r;x=g.x+Math.cos(g.angle+a)*sh.r;y=g.y+Math.sin(g.angle+a)*sh.r;}
   const d=(px-x)**2+(py-y)**2;if(d<best){best=d;found=off+s;}}off+=g.length;});return found;}
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 els.forEach(root=>{
  const primary=root.classList.contains('p');
  const S={color:'#ffffff',trailColor:primary?'#e4c8ff':'#b75cf8',duration:primary?4:5,thickness:1.2,radius:999,trailLength:.3,stars:1,glow:.7,sparkle:true,direction:1,hover:'lap',clickPulse:true};
  const canvas=document.createElement('canvas');canvas.className='sbl';canvas.setAttribute('aria-hidden','true');root.prepend(canvas);const ctx=canvas.getContext('2d');if(!ctx)return;
  const head=hex(S.color),tail=hex(S.trailColor),point={x:0,y:0,nx:0,ny:-1};
  const st={width:0,height:0,dpr:1,phase:0,velocity:0,motion:0,lap:-1,time:0,reveal:0,boost:0,flash:0,emit:0,hovered:false,visible:true};
  const pulses=[],dust=[];let raf=0,last=performance.now(),resizePending=false;
  const applyMeasure=()=>{st.width=root.offsetWidth;st.height=root.offsetHeight;st.dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round((st.width+BLEED*2)*st.dpr));canvas.height=Math.max(1,Math.round((st.height+BLEED*2)*st.dpr));};
  const local=e=>{const r=root.getBoundingClientRect();return[(e.clientX-r.left)*(r.width?st.width/r.width:1),(e.clientY-r.top)*(r.height?st.height/r.height:1)];};
  const shapeFor=()=>outline(Math.max(1,st.width-S.thickness),Math.max(1,st.height-S.thickness),S.radius-S.thickness/2);
  const stroke=(x1,y1,x2,y2,w,c)=>{ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
  function drawTrail(s,sh,hd,len,sign,inten,tip=true){if(len<.5||inten<=0)return;const steps=clamp(Math.ceil(len/2),2,90);pointAt(sh,hd,point);let px=point.x,py=point.y;
   for(let i=1;i<=steps;i++){pointAt(sh,hd-sign*len*(i/steps),point);const u=1-(i-.5)/steps,fade=u*u*inten;let tone=mix(tail,head,u);tone=mix(tone,WHITE,u**6*.65);
    ctx.lineCap=tip&&i===1?'round':'butt';stroke(px,py,point.x,point.y,2+6*s.glow,rgba(tone,fade*.2*s.glow));stroke(px,py,point.x,point.y,s.thickness,rgba(tone,fade));px=point.x;py=point.y;}}
  function drawHead(s,x,y,inten,tw){if(inten<=0)return;const reach=12+40*s.glow,b=ctx.createRadialGradient(x,y,0,x,y,reach),str=.4*s.glow*inten;
   b.addColorStop(0,rgba(head,str));b.addColorStop(.2,rgba(head,str*.4));b.addColorStop(.5,rgba(head,str*.1));b.addColorStop(1,rgba(head,0));ctx.fillStyle=b;ctx.fillRect(x-reach,y-reach,reach*2,reach*2);
   if(!s.sparkle)return;const size=1+s.thickness*.6,core=ctx.createRadialGradient(x,y,0,x,y,size*2.2);
   core.addColorStop(0,rgba(WHITE,inten));core.addColorStop(.4,rgba(mix(head,WHITE,.5),inten*.9));core.addColorStop(1,rgba(head,0));ctx.fillStyle=core;ctx.beginPath();ctx.arc(x,y,size*2.2,0,TAU);ctx.fill();
   const sp=(3+4*s.glow+s.thickness*1.5)*tw,hz=ctx.createLinearGradient(x-sp,y,x+sp,y);hz.addColorStop(0,rgba(head,0));hz.addColorStop(.5,rgba(WHITE,inten*.95));hz.addColorStop(1,rgba(head,0));stroke(x-sp,y,x+sp,y,1,hz);
   const vt=ctx.createLinearGradient(x,y-sp,x,y+sp);vt.addColorStop(0,rgba(head,0));vt.addColorStop(.5,rgba(WHITE,inten*.95));vt.addColorStop(1,rgba(head,0));stroke(x,y-sp,x,y+sp,1,vt);}
  function spawnDust(x,y,nx,ny,speed){if(dust.length>48)return;const push=3+Math.random()*10,drift=(Math.random()-.5)*8;
   dust.push({x:x+nx*(Math.random()*3-1),y:y+ny*(Math.random()*3-1),vx:nx*push-ny*drift-speed*-ny*.04,vy:ny*push+nx*drift-speed*nx*.04,age:0,life:.35+Math.random()*.5,size:.45+Math.random()*.7,seed:Math.random()*TAU});}
  function draw(base,sh){const s=st.boost>.001?Object.assign({},base,{glow:Math.min(1.5,base.glow+.4*st.boost)}):base;
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);if(st.width<2||st.height<2)return;const off=(BLEED+s.thickness/2)*st.dpr;
   ctx.setTransform(st.dpr,0,0,st.dpr,off,off);ctx.globalCompositeOperation='lighter';ctx.lineCap='butt';
   const total=sh.total,spacing=total/s.stars,speed=Math.abs(st.motion),sign=st.motion>=0?1:-1,len=Math.min(speed*s.trailLength*s.duration,spacing*.92,total*.6),inten=st.reveal*(1+.4*st.boost+.6*st.flash);
   const ring=st.flash*.32+st.boost*st.reveal*.12;if(ring>.005){ctx.lineWidth=s.thickness+2*s.glow;ctx.strokeStyle=rgba(head,ring);ctx.beginPath();ctx.roundRect(0,0,Math.max(1,st.width-s.thickness),Math.max(1,st.height-s.thickness),Math.max(0,sh.r));ctx.stroke();}
   const still=clamp(1-speed/Math.max(1,total/s.duration*.6),0,1)*Math.min(1,inten),rest=(10+14*s.glow+s.thickness*2)*still;
   for(let i=0;i<s.stars;i++){const hd=st.phase+i*spacing;drawTrail(s,sh,hd,len,sign,Math.min(1,inten));if(still>.01){drawTrail(s,sh,hd,rest,1,still,false);drawTrail(s,sh,hd,rest,-1,still,false);}}
   pulses.forEach(p=>{const fade=(1-p.age/.65)**2,travel=total/2*(1-(1-Math.min(1,p.age/.5))**2),tl=Math.min(travel,total*.16);
    [1,-1].forEach(w=>{const fr=p.origin+w*travel;drawTrail(s,sh,fr,tl,w,fade);pointAt(sh,fr,point);drawHead(s,point.x,point.y,fade*.8,.8);});});
   for(let i=0;i<s.stars;i++){pointAt(sh,st.phase+i*spacing,point);const tw=.82+.18*Math.sin(st.time*6.1+i*2.3)*Math.sin(st.time*2.7+i);drawHead(s,point.x,point.y,Math.min(1.3,inten),tw);}
   dust.forEach(m=>{const left=1-m.age/m.life,sh2=.45+.55*Math.sin(st.time*20+m.seed),a=left*sh2*st.reveal*.9;if(a<=.01)return;ctx.fillStyle=rgba(mix(tail,WHITE,.6),a);ctx.beginPath();ctx.arc(m.x,m.y,m.size*(.6+.4*left),0,TAU);ctx.fill();});}
  function frame(now){raf=0;if(!alive())return;if(resizePending){resizePending=false;applyMeasure();}
   const s=S,dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;st.time+=dt;
   const sh=shapeFor(),total=sh.total,spacing=total/s.stars,cruise=reduce?0:s.direction*total/s.duration;
   st.reveal+=(1-st.reveal)*(1-Math.exp(-dt/.16));st.flash*=Math.exp(-dt/.22);st.velocity+=(cruise-st.velocity)*(1-Math.exp(-dt/.45));
   let extra=0;if(st.lap>=0){const before=ease(Math.min(1,st.lap/LAP));st.lap+=dt;extra=(ease(Math.min(1,st.lap/LAP))-before)*total*s.direction;if(st.lap>=LAP)st.lap=-1;}
   st.motion=st.velocity+extra/dt;st.phase=wrap(st.phase+st.velocity*dt+extra,total);
   const pace=Math.abs(st.motion)/Math.max(1,Math.abs(total/s.duration));
   if(s.sparkle&&!reduce&&st.reveal>.05){st.emit+=dt*(2+6*Math.min(2,pace))*s.stars;while(st.emit>1){st.emit-=1;pointAt(sh,st.phase+Math.floor(Math.random()*s.stars)*spacing,point);spawnDust(point.x,point.y,point.nx,point.ny,st.motion);}}
   for(let i=dust.length-1;i>=0;i--){const m=dust[i];m.age+=dt;m.x+=m.vx*dt;m.y+=m.vy*dt;m.vx*=Math.exp(-dt*2.2);m.vy*=Math.exp(-dt*2.2);if(m.age>=m.life)dust.splice(i,1);}
   for(let i=pulses.length-1;i>=0;i--){pulses[i].age+=dt;if(pulses[i].age>=.65)pulses.splice(i,1);}
   draw(s,sh);if(st.visible)raf=requestAnimationFrame(frame);}
  const wake=()=>{if(raf||!st.visible||!alive())return;last=performance.now();raf=requestAnimationFrame(frame);};
  const pulse=o=>{pulses.push({origin:o,age:0});if(pulses.length>4)pulses.shift();st.flash=1;wake();};
  ON(root,'pointerenter',()=>{st.hovered=true;if(st.lap<0&&!reduce)st.lap=0;wake();});
  ON(root,'pointerleave',()=>{st.hovered=false;});
  ON(root,'pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;const[x,y]=local(e);pulse(project(shapeFor(),x-S.thickness/2,y-S.thickness/2));});
  new ResizeObserver(()=>{resizePending=true;wake();}).observe(root);
  new IntersectionObserver(en=>{st.visible=en.some(x=>x.isIntersecting);if(st.visible)wake();}).observe(root);
  resizePending=true;wake();
 });
})();

// liens internes : défilement dans la page
on(R,'click',e=>{const a=e.target.closest&&e.target.closest('a');if(!a)return;
 const act=a.getAttribute('data-act');if(act){e.preventDefault();ACT(act);return;}
 const h=a.getAttribute('href')||'';if(h.startsWith('#')&&h.length>1){const t=R.getElementById(h.slice(1));if(t){e.preventDefault();t.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});}}});
// formulaire de contact : ouvre la messagerie avec le message prêt
R.getElementById('form').addEventListener('submit',e=>{e.preventDefault();const f=e.target,mail=f.querySelector('input').value.trim(),msg=f.querySelector('textarea').value.trim();
 if(!msg){f.querySelector('textarea').focus();return;}
 location.href='mailto:mentora.officiel@gmail.com?subject='+encodeURIComponent('Contact depuis le site Mentora')+'&body='+encodeURIComponent(msg+(mail?'\n\nMon e-mail : '+mail:''));
 R.getElementById('sent').style.display='block';});
// blog : les derniers vrais articles
(function(){const box=R.getElementById('posts');if(!box)return;const esc=t=>String(t||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 const grads=['radial-gradient(120% 100% at 0% 0%,#a742fa,#3a1663 55%,#140a1d)','radial-gradient(120% 100% at 100% 0%,#09b1ba,#173a44 55%,#0d1418)','radial-gradient(120% 100% at 50% 0%,#d9894a,#4a2a16 55%,#160d08)'];
 fetch('/api/blog/articles?page=1',{cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.json():null).then(d=>{if(dead)return;const list=((d&&d.articles)||[]).filter(a=>a.published&&a.published_slug).slice(0,3);
  if(!list.length){box.innerHTML='<p class="intro" style="margin-top:24px">Les premiers articles arrivent bientôt.</p>';return;}
  box.innerHTML=list.map((a,i)=>{const p=a.published,cat=(p.categories&&p.categories[0])||p.category||'Conseils';
   const cover=p.cover?'<img src="'+esc(p.cover)+'" alt="'+esc(p.coverAlt)+'" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">':'<i style="background:'+grads[i%3]+'"></i>';
   return '<a class="post rv" href="/blog/'+esc(a.published_slug)+'" style="transition-delay:'+(i*.1)+'s"><div class="cover">'+cover+'</div><div class="body"><span class="cat">'+esc(cat)+'</span><h4>'+esc(p.title)+'</h4><p>'+esc(p.excerpt)+'</p>'+(a.readingMinutes?'<small>'+a.readingMinutes+' min de lecture</small>':'')+'</div></a>';}).join('');
  box.querySelectorAll('.rv').forEach(el=>io.observe(el));
  if(matchMedia('(hover:hover) and (pointer:fine)').matches)box.querySelectorAll('.post').forEach(el=>{el.classList.add('glow');el.style.position='relative';el.classList.add('bd')});
 }).catch(()=>{});})();

 return ()=>{dead=true;cancelAnimationFrame(raf);timers.forEach(f=>f());io.disconnect();};
}
