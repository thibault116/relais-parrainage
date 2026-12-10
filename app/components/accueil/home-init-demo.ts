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
// effets de souris à tester (PC) : 0 actuel · 1 aimant · 2 constellation · 3 comète
(function(){
 const bar=R.getElementById('fxbar');if(!bar||!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
 const ON=(t,e,f,o)=>{if(typeof on==='function')on(t,e,f,o);else t.addEventListener(e,f,o);};
 const alive=()=>typeof dead==='undefined'||!dead;
 const M=R.querySelector('main').parentNode,spotEl=R.getElementById('spot');
 const cv=R.getElementById('fxcv'),ctx=cv.getContext('2d'),dot=R.getElementById('fxdot'),ring=R.getElementById('fxring');
 let fx=0;try{fx=+localStorage.getItem('mentora-fx')||0}catch(e){}
 let W=0,H=0,dpr=1,mx=-999,my=-999,sx=-999,sy=-999,rx=-999,ry=-999,inside=false,loop=0;
 const trail=[],parts=[];let mag=null,tilt=null;
 function size(){dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
 size();ON(window,'resize',size);
 function resetEl(){if(mag){mag.style.transform='';mag=null;}if(tilt){tilt.style.transform='';tilt=null;}ring.classList.remove('big');ring.style.width=ring.style.height=ring.style.borderRadius='';}
 function set(n){fx=n;try{localStorage.setItem('mentora-fx',n)}catch(e){}
  bar.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.fx===n));
  [1,2,3].forEach(i=>M.classList.toggle('fx'+i,i===n));spotEl.style.display=n?'none':'';cv.style.display=(n===2||n===3)?'block':'none';
  resetEl();trail.length=0;parts.length=0;ctx.clearRect(0,0,W,H);if(n&&!loop)loop=requestAnimationFrame(frame);}
 bar.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>set(+b.dataset.fx)));
 ON(window,'pointermove',e=>{mx=e.clientX;my=e.clientY;inside=true;if(sx<-900){sx=rx=mx;sy=ry=my;}
  if(fx!==1)return;
  const t0=(e.composedPath&&e.composedPath()[0])||e.target,t=t0&&t0.closest?t0:null;
  const b=t&&t.closest('.btn,.fxbar button,.seg button,.dpick button,.tabs a,.mtabs a');
  if(b!==mag){if(mag)mag.style.transform='';mag=b;}
  if(mag&&!mag.closest('.fxbar')){const r=mag.getBoundingClientRect(),dx=mx-(r.left+r.width/2),dy=my-(r.top+r.height/2);mag.style.transform='translate('+dx*.22+'px,'+dy*.3+'px)';}
  const c=t&&t.closest('.rolec,.cbox,.discord,.final,.li,.qa');
  if(c!==tilt){if(tilt)tilt.style.transform='';tilt=c;}
  if(tilt&&!tilt.matches('.li,.qa')){const r=tilt.getBoundingClientRect(),px=(mx-r.left)/r.width-.5,py=(my-r.top)/r.height-.5;tilt.style.transition='transform .15s';tilt.style.transform='perspective(1000px) rotateX('+(-py*6)+'deg) rotateY('+(px*7)+'deg) translateZ(0)';}
  ring.classList.toggle('big',!!(t&&t.closest('a,button,.li,.qa,.rolec')));
 },{passive:true});
 ON(document,'pointerleave',()=>{inside=false;resetEl();});
 const fr=R.getElementById('dframe');if(fr){ON(fr,'pointerenter',()=>{inside=false;resetEl();});}
 ON(window,'pointerdown',e=>{if(fx!==3)return;for(let i=0;i<22;i++){const a=Math.random()*Math.PI*2,v=1.5+Math.random()*4.5;parts.push({x:e.clientX,y:e.clientY,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,s:1+Math.random()*2.2});}});
 function frame(){
  loop=0;if(!alive()||!fx){ctx.clearRect(0,0,W,H);return;}
  sx+=(mx-sx)*.2;sy+=(my-sy)*.2;rx+=(mx-rx)*.16;ry+=(my-ry)*.16;
  if(fx===1){dot.style.opacity=ring.style.opacity=inside?1:0;dot.style.transform='translate('+mx+'px,'+my+'px)';
   if(mag&&!mag.closest('.fxbar')){const r=mag.getBoundingClientRect();ring.style.width=(r.width+14)+'px';ring.style.height=(r.height+14)+'px';ring.style.borderRadius=Math.min(r.height/2+7,999)+'px';rx+=((r.left+r.width/2)-rx)*.25;ry+=((r.top+r.height/2)-ry)*.25;}
   else{ring.style.width=ring.style.height='';ring.style.borderRadius='';}
   const w=ring.offsetWidth,h=ring.offsetHeight;ring.style.transform='translate('+(rx-w/2)+'px,'+(ry-h/2)+'px)';}
  if(fx===2){ctx.clearRect(0,0,W,H);if(inside){const S=34,R=250,oy=scrollY%S,pts=[];
    const i0=Math.floor((sx-R)/S),i1=Math.ceil((sx+R)/S),j0=Math.floor((sy-R+oy)/S),j1=Math.ceil((sy+R+oy)/S);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const x=i*S,y=j*S-oy,dx=x-sx,dy=y-sy,d=Math.hypot(dx,dy);if(d>R)continue;
     const k=1-d/R,push=k*k*30,px=x+(d?dx/d*push:0),py=y+(d?dy/d*push:0);pts.push([i,j,px,py,k]);}
    const map=new Map(pts.map(p=>[p[0]+','+p[1],p]));ctx.lineWidth=1;
    for(const p of pts){for(const [a,b] of [[1,0],[0,1]]){const q=map.get((p[0]+a)+','+(p[1]+b));if(!q)continue;const al=Math.min(p[4],q[4])*.45;ctx.strokeStyle='rgba(183,92,248,'+al+')';ctx.beginPath();ctx.moveTo(p[2],p[3]);ctx.lineTo(q[2],q[3]);ctx.stroke();}}
    for(const p of pts){ctx.fillStyle='rgba('+(200+p[4]*55|0)+','+(150+p[4]*60|0)+',255,'+(p[4]*.95)+')';ctx.beginPath();ctx.arc(p[2],p[3],1+p[4]*2.2,0,7);ctx.fill();}
    const g=ctx.createRadialGradient(sx,sy,0,sx,sy,90);g.addColorStop(0,'rgba(136,58,245,.22)');g.addColorStop(1,'rgba(136,58,245,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(sx,sy,90,0,7);ctx.fill();}}
  if(fx===3){ctx.clearRect(0,0,W,H);if(inside){trail.push([sx,sy]);const sp=Math.hypot(mx-sx,my-sy);if(sp>6&&Math.random()<.5)parts.push({x:sx,y:sy,vx:(Math.random()-.5)*1.6,vy:(Math.random()-.5)*1.6-.4,l:1,s:.8+Math.random()*1.6});}
   if(trail.length>34||(!inside&&trail.length))trail.shift();if(trail.length>34)trail.shift();
   ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
   for(let i=1;i<trail.length;i++){const k=i/trail.length,a=trail[i-1],b=trail[i];ctx.strokeStyle='hsla('+(272+k*40)+',95%,'+(55+k*20)+'%,'+(k*.85)+')';ctx.lineWidth=k*14;ctx.shadowBlur=22*k;ctx.shadowColor='#b75cf8';ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
   ctx.shadowBlur=0;
   for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.x+=p.vx;p.y+=p.vy;p.vx*=.96;p.vy=p.vy*.96+.03;p.l-=.022;if(p.l<=0){parts.splice(i,1);continue;}
    ctx.fillStyle='rgba(235,200,255,'+p.l+')';ctx.beginPath();ctx.arc(p.x,p.y,p.s*p.l+.3,0,7);ctx.fill();}
   ctx.globalCompositeOperation='source-over';}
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
