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
const ids=['accueil','comment','faq','blog','contact'];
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
 const sel='.step,.card,.post,.cbox,.float,.discord,.li,.qa,.hvis,.phone,.hphone,.final,.shot,.ui,.app li';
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



// démo fictive : téléphone cliquable
(function(){const ph=R.getElementById('dphone');if(!ph)return;
 const data=JSON.parse(ph.dataset.demo),views=[...ph.querySelectorAll('.dview')],nav=[...ph.querySelectorAll('.dnav button')],scr=ph.querySelector('.dscr'),toast=ph.querySelector('.dtoast');let tt;
 const $=id=>ph.querySelector('#'+id);
 function open(v){views.forEach(x=>x.classList.toggle('on',x.dataset.v===v));const tab=({detail:'explore',chat:'messages'})[v]||v;nav.forEach(b=>b.classList.toggle('on',b.dataset.go===tab));scr.scrollTop=0}
 function say(t){toast.textContent=t;toast.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove('on'),2400)}
 ph.addEventListener('click',e=>{const t=e.target.closest('[data-go],[data-seg],[data-svc],[data-chat],[data-say]');if(!t||!ph.contains(t))return;
  if(t.dataset.go)open(t.dataset.go);
  else if(t.dataset.seg){ph.querySelectorAll('[data-seg]').forEach(b=>b.classList.toggle('on',b===t));ph.querySelectorAll('[data-list]').forEach(l=>l.hidden=l.dataset.list!==t.dataset.seg);scr.scrollTop=0}
  else if(t.dataset.svc){const v=data.s[+t.dataset.svc];$('ddT').textContent=v.t;$('ddD').textContent=v.d;$('ddP').textContent=v.p;$('ddF').textContent=v.f;$('ddLen').textContent=v.l;$('ddN').textContent=v.n;$('ddS').textContent=v.r;$('ddA').src=v.a;open('detail')}
  else if(t.dataset.chat){const c=data.c[+t.dataset.chat];$('dcN').textContent=c.n;$('dcA').src=c.a;const th=$('dcT');th.textContent='';c.m.forEach(([w,txt],i)=>{const b=document.createElement('div');b.className='dbub'+(w==='out'?' out':'');b.style.animationDelay=(i*.08)+'s';b.textContent=txt;th.appendChild(b)});open('chat')}
  else if(t.dataset.say)say(t.dataset.say)});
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
(function(){const box=R.getElementById('posts');const esc=t=>String(t||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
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
