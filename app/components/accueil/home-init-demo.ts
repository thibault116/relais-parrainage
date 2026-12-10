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
// effets de souris à tester (PC) : 0 actuel · 1 lettres · 2 essaim · 3 profondeur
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
 function set(n){fx=n;try{localStorage.setItem('mentora-fx2',n)}catch(e){}
  bar.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.fx===n));
  [1,2,3].forEach(i=>M.classList.toggle('fx'+i,i===n));spotEl.style.display=n?'none':'';cv.style.display=n===2?'block':'none';
  clearLetters();if(n===1)split();if(n===2)seed();ctx.clearRect(0,0,W,H);M.style.removeProperty('--px');M.style.removeProperty('--py');
  if(n&&!loop)loop=requestAnimationFrame(frame);}
 bar.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>set(+b.dataset.fx)));
 ON(window,'pointermove',e=>{if(mx<-900){ax=bx=e.clientX;ay=by=e.clientY;}mx=e.clientX;my=e.clientY;inside=true;moved=true;},{passive:true});
 ON(window,'scroll',()=>{moved=true;},{passive:true});
 ON(document,'pointerleave',()=>{inside=false;clearLetters();});
 const fr=R.getElementById('dframe');if(fr)ON(fr,'pointerenter',()=>{inside=false;clearLetters();});
 ON(window,'pointerdown',e=>{if(fx!==2)return;for(const p of parts){const dx=p.x-e.clientX,dy=p.y-e.clientY,d=Math.hypot(dx,dy)||1;if(d<380){const f=(1-d/380)*18;p.vx+=dx/d*f;p.vy+=dy/d*f;}}});
 function frame(t){loop=0;if(!alive()||!fx){ctx.clearRect(0,0,W,H);return;}
  if(fx===1&&moved){moved=false;if(inside)letters();}
  if(fx===2)swarm(t||0);
  if(fx===3){const tx=inside?(mx/W-.5)*2:0,ty=inside?(my/H-.5)*2:0;px+=(tx-px)*.08;py+=(ty-py)*.08;M.style.setProperty('--px',px.toFixed(4));M.style.setProperty('--py',py.toFixed(4));
   ax+=(mx-ax)*.07;ay+=(my-ay)*.07;bx+=(mx-bx)*.03;by+=(my-by)*.03;aur[0].style.transform='translate('+ax+'px,'+ay+'px)';aur[1].style.transform='translate('+(W-bx)+'px,'+(H-by)+'px)';}
  loop=requestAnimationFrame(frame);}
 set([0,1,2,3].includes(fx)?fx:0);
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
