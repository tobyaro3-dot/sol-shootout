/* Head 2 Head screens: player setup, Head 2 Head list, opening links, results. Uses Online (online.js) and SolRules. */
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DOWN="Can't reach the game server. Check your connection.";

document.head.insertAdjacentHTML('beforeend',`<style>
.onOpts{display:grid;gap:8px}
.onOpt{text-align:left}
.onNamePrev{font:italic 900 34px/1 var(--disp);text-transform:uppercase;color:var(--sand)}
.onNamePrev b{color:var(--sol)}
.onWheelBox{position:relative;height:200px;margin:4px 0}
.onWheelBox::before{content:"";position:absolute;left:0;right:0;top:80px;height:40px;border-top:2px solid var(--sol);border-bottom:2px solid var(--sol);pointer-events:none}
.onWheel{list-style:none;margin:0;padding:80px 0;height:200px;box-sizing:border-box;overflow-y:auto;scroll-snap-type:y mandatory;-webkit-mask-image:linear-gradient(transparent,#000 35%,#000 65%,transparent);mask-image:linear-gradient(transparent,#000 35%,#000 65%,transparent);scrollbar-width:none}
.onWheel::-webkit-scrollbar{display:none}
.onWheel li{height:40px;line-height:40px;text-align:center;scroll-snap-align:center;font:italic 900 30px/40px var(--disp);color:rgba(236,229,221,.45);cursor:pointer}
.onWheel li.sel{color:var(--sol)}
.onMsg{min-height:20px;color:#FF6B5B!important;font-weight:600}
.onCodeBig{font:italic 900 46px/1 var(--disp);letter-spacing:3px;color:var(--sol);background:var(--panel);padding:14px 16px;text-align:center}
.onPCard{background:var(--panel);padding:14px 16px;display:grid;gap:4px}
.onPCard b{font:italic 900 30px/1 var(--disp);text-transform:uppercase;color:var(--sand)}
.onPCard small{font:600 14px var(--body);color:rgba(236,229,221,.7)}
#onCode{font:italic 900 32px var(--disp);letter-spacing:3px;text-transform:uppercase;text-align:center;background:var(--panel);color:var(--sand);border:2px solid rgba(126,202,201,.4);padding:10px;min-height:56px;width:100%;box-sizing:border-box}
#onToast{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%) translateY(20px);background:var(--sand);color:var(--navy);font:700 15px var(--body);padding:12px 16px;max-width:88vw;opacity:0;pointer-events:none;transition:.25s;z-index:50;text-align:center}
#onToast.on{opacity:1;transform:translateX(-50%)}
</style>`);

document.body.insertAdjacentHTML('beforeend',`
<div class="ov" id="onName"><div class="card">
  <span class="kick">Head 2 Head</span><h2>Pick your name</h2>
  <div class="onOpts" id="onOpts"></div>
  <button class="link" id="onMore">Show me 3 more</button>
  <button class="link" id="onHave">I already have a player</button>
  <button class="link onBack">Back</button>
</div></div>
<div class="ov" id="onNum"><div class="card">
  <span class="kick">Head 2 Head</span><h2>Pick your number</h2>
  <p>Like your jersey. Any number 1–99.</p>
  <div class="onNamePrev" id="onNumPrev"></div>
  <div class="onWheelBox"><ul class="onWheel" id="onWheel"></ul></div>
  <p class="onMsg" id="onNumMsg"></p>
  <button id="onNumGo">Continue</button>
  <button class="link onBack">Back</button>
</div></div>
<div class="ov" id="onIn"><div class="card">
  <span class="kick">Head 2 Head</span><h2>You're in</h2>
  <div class="onPCard"><b id="onInName"></b><small>Your player card</small></div>
  <p>Your player code. You need it to get your player back on a new phone.</p>
  <div class="onCodeBig" id="onInCode"></div>
  <p>Screenshot it or ask a parent to save it.</p>
  <button id="onInGo">Continue</button>
</div></div>
<div class="ov" id="onRecover"><div class="card">
  <span class="kick">Head 2 Head</span><h2>Got a player code?</h2>
  <p>Type the code you saved when you made your player.</p>
  <input id="onCode" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC-123">
  <p class="onMsg" id="onCodeMsg"></p>
  <button id="onCodeGo">Restore</button>
  <button class="link onBack">Back</button>
</div></div>
<div id="onToast" role="status" aria-live="polite"></div>`);

let toastT;
function toast(msg){const t=$('onToast');t.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),3200)}
const serverDown=()=>toast(DOWN);
const show=id=>{for(const o of ['onName','onNum','onIn','onRecover'])$(o).classList.toggle('on',o===id)};

/* ---------- setup ---------- */
let pick=null,shown=[],num=10,done=null;
function rollNames(){
  const R=window.SolRules,prev=new Set(shown.map(n=>n.adj+'|'+n.noun)),out=[],used=new Set();
  while(out.length<3){const adj=R.ADJ[Math.random()*R.ADJ.length|0],noun=R.NOUN[Math.random()*R.NOUN.length|0],k=adj+'|'+noun;
    if(prev.has(k)||used.has(k)||out.some(o=>o.adj===adj||o.noun===noun))continue;used.add(k);out.push({adj,noun})}
  shown=out;
  $('onOpts').innerHTML=out.map((n,i)=>`<button class="ghost onOpt" data-i="${i}" data-adj="${esc(n.adj)}" data-noun="${esc(n.noun)}">${esc(n.adj)} ${esc(n.noun)}</button>`).join('');
}
function selectNum(n,scroll){
  num=n;for(const li of $('onWheel').children)li.classList.toggle('sel',+li.dataset.n===n);
  $('onNumPrev').innerHTML=`${esc(pick.adj)} ${esc(pick.noun)} <b>${n}</b>`;
  if(scroll){const w=$('onWheel');w.scrollTop=(n-1)*40}
}
$('onWheel').innerHTML=Array.from({length:99},(_,i)=>`<li data-n="${i+1}">${i+1}</li>`).join('');
let wheelT;
$('onWheel').addEventListener('scroll',()=>{clearTimeout(wheelT);wheelT=setTimeout(()=>{const n=Math.min(99,Math.max(1,Math.round($('onWheel').scrollTop/40)+1));if(n!==num)selectNum(n,false)},90)});
$('onWheel').addEventListener('click',e=>{const li=e.target.closest('li');if(li)selectNum(+li.dataset.n,true)});
$('onOpts').addEventListener('click',e=>{const b=e.target.closest('.onOpt');if(!b)return;pick=shown[+b.dataset.i];$('onNumMsg').textContent='';show('onNum');selectNum(num,true)});
$('onMore').onclick=rollNames;
$('onHave').onclick=()=>{$('onCodeMsg').textContent='';$('onCode').value='';show('onRecover');setTimeout(()=>$('onCode').focus(),50)};
for(const b of document.querySelectorAll('.onBack'))b.onclick=()=>{const cur=b.closest('.ov').id;if(cur==='onName')finish(false);else show('onName')};

let busy=false;
$('onNumGo').onclick=async()=>{
  if(busy)return;busy=true;$('onNumGo').disabled=true;$('onNumMsg').textContent='';
  const r=await Online.createPlayer(pick.adj,pick.noun,num);busy=false;$('onNumGo').disabled=false;
  if(r.ok){$('onInName').textContent=r.body.player.name;$('onInCode').textContent=r.body.recovery;show('onIn');return}
  if(r.status===409)$('onNumMsg').textContent=`${pick.adj} ${pick.noun} ${num} is taken. Try another number.`;
  else if(r.status===429)$('onNumMsg').textContent='Too many new players from here. Try again later.';
  else serverDown();
};
$('onInGo').onclick=()=>finish(true);
$('onCodeGo').onclick=async()=>{
  if(busy)return;busy=true;$('onCodeMsg').textContent='';
  const r=await Online.recover($('onCode').value);busy=false;
  if(r.ok){toast(`Welcome back, ${r.body.player.name}`);finish(true)}
  else if(r.status===404)$('onCodeMsg').textContent="We couldn't find that code. Check it and try again.";
  else if(r.status===429)$('onCodeMsg').textContent='Too many tries. Wait a bit and try again.';
  else serverDown();
};
function finish(v){show(null);const d=done;done=null;if(d)d(v)}

async function ensurePlayer(){
  if(Online.hasPlayer()){
    const r=await Online.me();
    if(r.ok||Online.down(r))return true; // offline: let the next call show the message
    if(r.status===401)Online.forget();
  }
  if(done)return new Promise(res=>{const prev=done;done=v=>{prev(v);res(v)}});
  shown=[];rollNames();show('onName');
  return new Promise(res=>{done=res});
}

window.OnlineUI={ensurePlayer,toast,serverDown,DOWN,esc};
})();
