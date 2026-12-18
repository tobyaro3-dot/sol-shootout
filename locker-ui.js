/* Ball Locker screen: every ball spinning in 3D, what unlocks it, and the one you kick with.
   Progress lives on this phone (balls.js) and, for players with a profile, on the server too, so it follows them.
   Uses Balls (balls.js), Online and OnlineUI (online.js, online-ui.js). */
(function(){
const $=id=>document.getElementById(id);
document.head.insertAdjacentHTML('beforeend',`<style>
#lkScreen .card{max-width:520px;width:100%}
.lkHero{position:relative;height:min(64vw,300px);margin:0 -20px;background:radial-gradient(ellipse at 50% 55%,#1f4f80 0%,#123247 40%,rgba(6,21,32,0) 72%)}
.lkHero canvas{width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab}
.lkHero span{position:absolute;right:20px;bottom:6px;font:600 12px var(--body);color:var(--sea)}
#lkName{margin:0;font:italic 900 34px/1 var(--disp);text-transform:uppercase;color:var(--sand)}
#lkTag{margin:2px 0 8px!important;color:rgba(236,229,221,.75)}
.lkStat{display:flex;gap:12px;align-items:center}
.lkBar{flex:1;height:10px;background:var(--panel);overflow:hidden}
.lkBar i{display:block;height:100%;background:var(--sol);transition:width .4s}
#lkProg{font:800 17px/1 var(--disp);text-transform:uppercase;white-space:nowrap;color:var(--sand)}
#lkEquip{width:100%;margin-top:12px;text-align:center}
#lkEquip[disabled]{background:var(--panel)!important;color:var(--sea)!important;cursor:default}
#lkEquip.on{background:var(--panel)!important;color:var(--sol)!important}
.lkGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:6px}
.lkGrid button{position:relative;display:grid;justify-items:center;gap:2px;padding:8px 4px 10px!important;min-height:0;clip-path:none;background:var(--panel)!important;color:var(--sand)!important;text-align:center;border:2px solid transparent;font:inherit}
.lkGrid button[aria-pressed="true"]{border-color:var(--sol)}
.lkGrid canvas{width:100%;aspect-ratio:1;display:block}
.lkGrid button.lk canvas{filter:saturate(.7) brightness(.75)}
.lkGrid .n{font:italic 900 17px/1.05 var(--disp);text-transform:uppercase}
.lkGrid .r{font:600 12px/1.2 var(--body);color:var(--sea);min-height:2.4em;text-transform:none}
.lkGrid .on{position:absolute;top:6px;left:6px;background:var(--sol);color:var(--navy);font:900 12px/1 var(--disp);padding:3px 6px}
.lkGrid .padlock{position:absolute;top:6px;right:6px;width:22px;height:22px;border-radius:50%;background:var(--deep);display:grid;place-items:center}
.lkSw{display:grid;gap:8px;margin-top:12px}
.lkSw .row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.lkSw .row>span{width:60px;font:700 12px var(--disp);letter-spacing:1px;text-transform:uppercase;color:var(--sea)}
.lkSw button{min-height:0;clip-path:none;padding:0!important}
.lkSw button.c{width:34px;height:34px;border-radius:50%;border:3px solid transparent}
.lkSw button.c[aria-pressed="true"]{border-color:#fff}
.lkSw button.p{height:34px;padding:0 12px!important;background:transparent!important;color:var(--sand)!important;box-shadow:inset 0 0 0 2px var(--panel);font:800 16px var(--disp)}
.lkSw button.p[aria-pressed="true"]{color:var(--sol)!important;box-shadow:inset 0 0 0 2px var(--sol)}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<div class="ov" id="lkScreen"><div class="card">
  <span class="kick">Your collection</span><h2>Ball Locker</h2>
  <div class="lkHero"><canvas id="lkBig" aria-label="The selected ball, spinning"></canvas><span>Drag to spin</span></div>
  <div><p id="lkName"></p><p id="lkTag"></p><div class="lkStat"><div class="lkBar"><i id="lkFill"></i></div><b id="lkProg"></b></div>
    <div id="lkCustom"></div><button id="lkEquip"></button></div>
  <div class="lkGrid" id="lkGrid" role="group" aria-label="All balls"></div>
  <p class="onMsg" id="lkMsg" aria-live="polite"></p>
  <button class="link" id="lkBack">Back</button>
</div></div>`);

const NAMES=Balls.INFO,lockSvg='<svg width="11" height="13" viewBox="0 0 12 14" aria-hidden="true"><rect x="1" y="6" width="10" height="8" rx="2" fill="#7ECAC9"/><path d="M3.5 6V4.5a2.5 2.5 0 0 1 5 0V6" stroke="#7ECAC9" stroke-width="1.6" fill="none"/></svg>';
let L=Balls.load(),sel=L.eq.id,R=null,scene,cam,mesh,raf=0,rx=0.25,ry=0,vy=0.6,drag=null,last=0,syncT=0;
const count=()=>Balls.IDS.filter(id=>Balls.unlocked(id,L.p)).length;
const descOf=id=>id==='custom'?L.custom:{id};
function sub(){const s=$('lockSub');if(s)s.textContent=`${count()} of ${Balls.IDS.length} unlocked`}

/* ---- progress from the game ---- */
function changed(before){const now=Balls.IDS.filter(id=>Balls.unlocked(id,L.p)&&!before.includes(id));
  if(now.length){if(window.SFX)SFX.unlock();if(window.OnlineUI)OnlineUI.toast(`New ball unlocked: ${NAMES[now[0]].name}! Equip it in the Ball Locker.`)}
  Balls.save(L);sub();clearTimeout(syncT);syncT=setTimeout(sync,2500)}
function kick(goal){L=Balls.load();const b=Balls.IDS.filter(id=>Balls.unlocked(id,L.p));L.p=Balls.kick(L.p,goal);changed(b)}
function played(mode){L=Balls.load();const b=Balls.IDS.filter(id=>Balls.unlocked(id,L.p));L.p=Balls.played(L.p,mode);changed(b)}
/* the server keeps the most of each count and checks the weekly boards for the coach ball */
async function sync(pull){
  if(!window.Online||!Online.hasPlayer())return false;
  const r=pull?await Online.api('GET','/api/player?locker=1'):await Online.api('POST','/api/player',{action:'locker',p:L.p,eq:L.eq});
  if(!r.ok||!r.body.locker)return false;
  if(pull){L=Balls.load();L.p=Balls.merge(L.p,r.body.locker.p);if(!Balls.unlocked(L.eq.id,L.p))L.eq={id:'classic'};Balls.save(L);sub();return sync(false)}
  L=Balls.load();L.p=Balls.merge(L.p,r.body.locker.p);L.eq=Balls.cleanBall(r.body.locker.eq);Balls.save(L);sub();return true}

/* ---- the screen ---- */
function setup(){
  R=new THREE.WebGLRenderer({canvas:$('lkBig'),antialias:true,alpha:true});R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.setPixelRatio(Math.min(2,devicePixelRatio||1));
  scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(28,1,0.1,50);
  scene.add(new THREE.HemisphereLight(0xdfefff,0x203040,0.75));const k=new THREE.DirectionalLight(0xffffff,1.25);k.position.set(-2.5,3,4);scene.add(k);
  const rim=new THREE.DirectionalLight(0x7fb8ff,0.8);rim.position.set(3,1,-3);scene.add(rim);
  mesh=new THREE.Mesh(new THREE.SphereGeometry(1,96,48),new THREE.MeshPhysicalMaterial({roughness:0.38,clearcoat:0.7,clearcoatRoughness:0.25}));scene.add(mesh);
}
function teardown(){cancelAnimationFrame(raf);raf=0;if(R){mesh.geometry.dispose();mesh.material.dispose();R.dispose();R.forceContextLoss();R=null;
  const c=$('lkBig');c.replaceWith(c.cloneNode())}}   // a released canvas can't be drawn on again: next visit gets a fresh one
function size(){if(!R)return;const c=$('lkBig'),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;R.setSize(w,h,false);cam.aspect=w/h;cam.position.set(0,0.12,5.2);cam.updateProjectionMatrix()}
function grid(){
  $('lkGrid').innerHTML=Balls.IDS.map(id=>{const ok=Balls.unlocked(id,L.p);return `<button class="${ok?'':'lk'}" data-id="${id}" aria-pressed="${sel===id}" aria-label="${NAMES[id].name}${ok?'':', locked'}"><canvas width="192" height="192"></canvas>${L.eq.id===id?'<span class="on">On</span>':''}${ok?'':`<span class="padlock">${lockSvg}</span>`}<span class="n">${NAMES[id].name}</span><span class="r">${ok?(id==='classic'?'Starter ball':'Unlocked'):NAMES[id].req}</span></button>`}).join('');
  thumbs()}
/* each card's picture: drawn with the same renderer at card size, then the big view takes the canvas back */
function thumbs(){if(!R)return;const cs=$('lkGrid').querySelectorAll('canvas');R.setPixelRatio(1);R.setSize(192,192,false);cam.aspect=1;cam.position.set(0,0.1,4.6);cam.updateProjectionMatrix();
  Balls.IDS.forEach((id,i)=>{mesh.material.map=Balls.texture(descOf(id),512);mesh.material.needsUpdate=true;mesh.rotation.set(0.3,0.6+i,0);R.render(scene,cam);cs[i].getContext('2d').drawImage(R.domElement,0,0,192,192)});
  R.setPixelRatio(Math.min(2,devicePixelRatio||1));size();show3d()}
function show3d(){mesh.material.map=Balls.texture(descOf(sel),1024);mesh.material.needsUpdate=true}
function info(){
  const id=sel,ok=Balls.unlocked(id,L.p),[,nd]=Balls.need(id),hv=Balls.have(id,L.p);
  $('lkName').textContent=NAMES[id].name;$('lkTag').textContent=NAMES[id].tag;
  $('lkFill').style.width=(id==='classic'?100:Math.min(100,hv/nd*100))+'%';
  $('lkProg').textContent=id==='classic'?'Unlocked':ok?`${NAMES[id].req} ✓`:id==='coach'?(window.Online&&Online.hasPlayer()?'Not yet':'Needs a profile'):`${Math.min(hv,nd)} / ${nd}`;
  const e=$('lkEquip'),on=L.eq.id===id;e.className=on?'on':'';e.disabled=!ok;e.textContent=on?'Equipped':ok?'Equip':`Locked: ${NAMES[id].req.toLowerCase()}`;
  $('lkCustom').innerHTML=id==='custom'?customUI():'';
  $('lkGrid').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===id))}
function customUI(){const c=L.custom,P=Balls.PAL;
  return `<div class="lkSw"><div class="row"><span>Pattern</span>${Balls.PATS.map(p=>`<button class="p" data-pat="${p}" aria-pressed="${c.pat===p}">${p}</button>`).join('')}</div>${['main','accent','trim'].map(k=>`<div class="row"><span>${k}</span>${P[k].map(v=>`<button class="c" data-k="${k}" data-c="${v}" aria-label="${k} colour ${v}" aria-pressed="${c[k]===v}" style="background:${v}"></button>`).join('')}</div>`).join('')}</div>`}

$('lkGrid').onclick=e=>{const b=e.target.closest('button');if(!b)return;sel=b.dataset.id;show3d();info()};
$('lkCustom').onclick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.pat)L.custom.pat=b.dataset.pat;else L.custom[b.dataset.k]=b.dataset.c;L.custom=Balls.cleanBall(L.custom);
  if(L.eq.id==='custom')L.eq=L.custom;Balls.save(L);show3d();info();
  const i=Balls.IDS.indexOf('custom'),cv=$('lkGrid').querySelectorAll('canvas')[i];if(cv)thumbs()};
$('lkEquip').onclick=()=>{if(!Balls.unlocked(sel,L.p))return;L.eq=sel==='custom'?L.custom:{id:sel};Balls.save(L);
  $('lkMsg').textContent=`${NAMES[sel].name} equipped. It's your ball for every kick.`;grid();info();clearTimeout(syncT);syncT=setTimeout(sync,500)};

const hero=document.querySelector('.lkHero');
hero.addEventListener('pointerdown',e=>{if(e.target.id!=='lkBig')return;drag={x:e.clientX,y:e.clientY};try{e.target.setPointerCapture(e.pointerId)}catch(err){}});
hero.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;vy=dx*0.75;ry+=dx*0.012;rx=Math.max(-1,Math.min(1,rx+(e.clientY-drag.y)*0.01));drag={x:e.clientX,y:e.clientY}});
addEventListener('pointerup',()=>{drag=null});
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function loop(now){if(!R)return;const dt=Math.min(0.05,(now-(last||now))/1000);last=now;
  if(!drag){vy+=(0.6-vy)*Math.min(1,dt*1.5);if(!still())ry+=vy*dt}mesh.rotation.set(rx,ry,0);R.render(scene,cam);raf=requestAnimationFrame(loop)}
new ResizeObserver(size).observe(hero);

async function open(){
  for(const id of ['menu','onMatches','onMatch','pfScreen'])$(id)&&$(id).classList.remove('on');
  L=Balls.load();sel=L.eq.id;$('lkMsg').textContent='';$('lkScreen').classList.add('on');
  await Balls.ready;if(!$('lkScreen').classList.contains('on'))return;
  if(!R)setup();size();grid();info();last=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
  if(await sync(true)&&$('lkScreen').classList.contains('on')){L=Balls.load();grid();info()}}
function close(){$('lkScreen').classList.remove('on');teardown()}
$('lkBack').onclick=()=>{close();window.OnlineUI?OnlineUI.backHome():$('menu').classList.add('on')};
$('lockBtn').onclick=()=>open();
sub();if(window.Online&&Online.hasPlayer())setTimeout(()=>sync(true),3000);
window.Locker={open,close,kick,played,sync};
})();
