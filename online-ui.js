/* Head 2 Head screens: player setup, Head 2 Head list, opening links, results. Uses Online (online.js) and SolRules. */
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DOWN="Can't reach the game server. Check your connection.";

document.head.insertAdjacentHTML('beforeend',`<style>
.onOpts{display:grid;gap:8px}
.onOpt{text-align:left}
.onShirt{background:var(--panel);padding:14px 16px 10px;text-align:center;display:grid;gap:2px}
.onShirt small{font:800 15px var(--disp);letter-spacing:2px;text-transform:uppercase;color:var(--sand)}
#onJersey{font:italic 900 96px/1 var(--disp);color:var(--sol);min-height:96px}
#onJersey:empty::before{content:"–";color:rgba(236,229,221,.25)}
.onPad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.onPad button{clip-path:none;text-align:center;padding:0;min-height:58px;font:italic 900 30px var(--disp);background:var(--panel);color:var(--sand)}
.onPad button:active{background:var(--sol);color:var(--navy);transform:none}
.onPad .del{font:700 15px var(--body);text-transform:none}
.onMsg{min-height:20px;color:#FF6B5B!important;font-weight:600}
.onCodeBig{font:italic 900 46px/1 var(--disp);letter-spacing:3px;color:var(--sol);background:var(--panel);padding:14px 16px;text-align:center}
.onPCard{background:var(--panel);padding:14px 16px;display:grid;gap:4px}
.onPCard b{font:italic 900 30px/1 var(--disp);text-transform:uppercase;color:var(--sand)}
.onPCard small{font:600 14px var(--body);color:rgba(236,229,221,.7)}
/* stitched-on name tag: cream twill patch, navy letters, dashed stitching */
.ntag{display:inline-block;vertical-align:middle;margin-left:8px;padding:3px 7px 2px;background:#ECE5DD;color:#09202D;font:800 12px/1.1 var(--body);font-style:normal;letter-spacing:.3px;text-transform:none;border-radius:3px;outline:1px dashed rgba(9,32,45,.55);outline-offset:-3px;box-shadow:0 1px 0 rgba(0,0,0,.35);transform:rotate(-2deg);white-space:nowrap}
.onTagRow{display:grid;grid-template-columns:1fr 74px;gap:8px}
.onTagRow input{font:italic 900 26px var(--disp);text-transform:uppercase;text-align:center;background:var(--panel);color:var(--sand);border:2px solid rgba(126,202,201,.4);padding:10px 6px;min-height:56px;width:100%;box-sizing:border-box}
.onTagRow label{display:grid;gap:4px;font:600 13px var(--body);color:var(--sea)}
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
  <div class="onShirt"><small id="onNumPrev"></small><div id="onJersey" aria-live="polite"></div></div>
  <div class="onPad" id="onPad">${[1,2,3,4,5,6,7,8,9].map(k=>`<button data-k="${k}">${k}</button>`).join('')}<span></span><button data-k="0">0</button><button class="del" data-k="del" aria-label="Delete">⌫ Delete</button></div>
  <p class="onMsg" id="onNumMsg"></p>
  <button id="onNumGo">Continue</button>
  <button class="link onBack">Back</button>
</div></div>
<div class="ov" id="onTag"><div class="card">
  <span class="kick">Head 2 Head</span><h2>Add your name tag</h2>
  <p>Your first name and last initial, like Marcus L. Only people you play with see it, so they know it's you.</p>
  <div class="onTagRow"><label>First name<input id="onFirst" maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Marcus"></label><label>Last initial<input id="onInit" maxlength="1" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="L"></label></div>
  <p class="onMsg" id="onTagMsg"></p>
  <button id="onTagGo">Add tag</button>
  <button class="link" id="onTagSkip">Skip for now</button>
  <button class="link" id="onTagCancel" hidden>Cancel</button>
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
  <p id="onCodeHelp">Type the code you saved when you made your player.</p>
  <p class="onMsg" id="onCodeNote" hidden></p>
  <input id="onCode" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC-123">
  <p class="onMsg" id="onCodeMsg"></p>
  <button id="onCodeGo">Restore</button>
  <button class="link onBack">Back</button>
</div></div>
<div id="onToast" role="status" aria-live="polite"></div>`);

let toastT;
function toast(msg){const t=$('onToast');t.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),3200)}
const serverDown=()=>toast(DOWN);
let menuWasOn=false;
const show=id=>{if(id&&$('menu').classList.contains('on')){menuWasOn=true;$('menu').classList.remove('on')}for(const o of ['onName','onNum','onTag','onIn','onRecover'])$(o).classList.toggle('on',o===id)};

/* ---------- setup ---------- */
let pick=null,shown=[],num=0,done=null;
function rollNames(){
  const R=window.SolRules,prev=new Set(shown.map(n=>n.adj+'|'+n.noun)),out=[],used=new Set();
  while(out.length<3){const adj=R.ADJ[Math.random()*R.ADJ.length|0],noun=R.NOUN[Math.random()*R.NOUN.length|0],k=adj+'|'+noun;
    if(prev.has(k)||used.has(k)||out.some(o=>o.adj===adj||o.noun===noun))continue;used.add(k);out.push({adj,noun})}
  shown=out;
  $('onOpts').innerHTML=out.map((n,i)=>`<button class="ghost onOpt" data-i="${i}" data-adj="${esc(n.adj)}" data-noun="${esc(n.noun)}">${esc(n.adj)} ${esc(n.noun)}</button>`).join('');
}
let digits='';
function setDigits(d){
  digits=d;num=d?+d:0;
  $('onJersey').textContent=d;$('onNumGo').disabled=!d;$('onNumMsg').textContent='';
}
$('onPad').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;const k=b.dataset.k;
  if(k==='del')return setDigits(digits.slice(0,-1));
  if(digits.length>=2||(k==='0'&&!digits))return;setDigits(digits+k)});
addEventListener('keydown',e=>{if(!$('onNum').classList.contains('on'))return;
  if(/^[0-9]$/.test(e.key))$('onPad').querySelector(`[data-k="${e.key}"]`).click();else if(e.key==='Backspace')setDigits(digits.slice(0,-1));else if(e.key==='Enter'&&digits)$('onNumGo').click()});
$('onOpts').addEventListener('click',e=>{const b=e.target.closest('.onOpt');if(!b)return;pick=shown[+b.dataset.i];$('onNumPrev').textContent=`${pick.adj} ${pick.noun}`;setDigits('');show('onNum')});
$('onMore').onclick=rollNames;
function openCode(note){$('onCodeMsg').textContent='';$('onCode').value='';
  const sw=Online.hasPlayer()&&window.__h2hName?`This switches this device from ${window.__h2hName} to the player with this code.`:'';
  $('onCodeNote').textContent=note||sw;$('onCodeNote').hidden=!(note||sw);show('onRecover');setTimeout(()=>$('onCode').focus(),50)}
$('onHave').onclick=()=>{codeOnly=false;openCode()};
let codeOnly=false,signedOut=false;   // the code screen opened from a full match: Back leaves instead of going to the name picker
for(const b of document.querySelectorAll('.onBack'))b.onclick=()=>{const cur=b.closest('.ov').id;if(cur==='onName'||(cur==='onRecover'&&codeOnly)){codeOnly=false;finish(false)}else show('onName')};

let busy=false;
$('onNumGo').onclick=async()=>{
  if(busy||!digits)return;busy=true;$('onNumGo').disabled=true;$('onNumMsg').textContent='';
  const r=await Online.createPlayer(pick.adj,pick.noun,num);busy=false;$('onNumGo').disabled=!digits;
  if(r.ok){newPlayer=r.body;openTag('setup');return}
  if(r.status===409)$('onNumMsg').textContent=`${pick.adj} ${pick.noun} ${num} is taken. Try another number.`;
  else if(r.status===429)$('onNumMsg').textContent='Too many new players from here. Try again later.';
  else serverDown();
};
$('onInGo').onclick=()=>finish(true);

/* name tag ("Marcus L."): optional during setup, editable from the Head 2 Head screen */
const ntag=t=>t?`<span class="ntag">${esc(t)}</span>`:'';
let newPlayer=null,tagFrom=null,tagHas=false;
function openTag(from,has){tagFrom=from;$('onTagCancel').hidden=from!=='profile';$('onTagMsg').textContent='';$('onFirst').value='';$('onInit').value='';
  const hasTag=has!=null?has:!!(lastPlayer&&lastPlayer.tag);tagHas=hasTag;
  $('onTagSkip').textContent=from==='setup'?'Skip for now':from==='home'||(from==='profile'&&!hasTag)?'Not now':'Remove my tag';show('onTag');setTimeout(()=>$('onFirst').focus(),50)}
function showIn(tag){$('onInName').innerHTML=esc(newPlayer.player.name)+ntag(tag);$('onInCode').textContent=newPlayer.recovery;show('onIn')}
async function saveTag(first,initial){
  if(busy)return;busy=true;$('onTagMsg').textContent='';
  const r=await Online.api('POST','/api/player',{action:'tag',first,initial});busy=false;
  if(r.ok){const t=r.body.player.tag;if(tagFrom==='setup')return showIn(t);if(tagFrom==='home')return tagHome(r.body.player);if(tagFrom==='profile'){lastPlayer=r.body.player;show(null);return Profile.open()}show(null);return openList()}
  if(r.status===400)$('onTagMsg').textContent=first==null?"Couldn't remove your tag. Try again.":(/^[A-Za-z][A-Za-z'-]{1,11}$/.test(first.trim())&&/^[A-Za-z]$/.test(initial.trim())?'Pick a different first name.':'Use letters only: your first name and one letter for your last name.');
  else serverDown();
}
$('onTagCancel').onclick=()=>{show(null);Profile.open()};
$('onTagGo').onclick=()=>saveTag($('onFirst').value,$('onInit').value);
$('onTagSkip').onclick=()=>{if(tagFrom==='setup')return showIn(null);if(tagFrom==='home')return tagHome(null);if(tagFrom==='profile'&&!tagHas){show(null);return Profile.open()}saveTag(null,null)};
/* back to the home menu after the + Add name tag button */
function tagHome(p){show(null);if(menuWasOn)$('menu').classList.add('on');menuWasOn=false;if(p&&window.OnlineUI.tagged)OnlineUI.tagged(p)}
$('onCodeGo').onclick=async()=>{
  if(busy)return;busy=true;$('onCodeMsg').textContent='';
  const r=await Online.recover($('onCode').value);busy=false;
  if(r.ok){toast(`Welcome back, ${r.body.player.name}`);finish(true)}
  else if(r.status===404)$('onCodeMsg').textContent="We couldn't find that code. Check it and try again.";
  else if(r.status===429)$('onCodeMsg').textContent='Too many tries. Wait a bit and try again.';
  else serverDown();
};
function finish(v){show(null);if(menuWasOn&&!v)$('menu').classList.add('on');menuWasOn=false;const d=done;done=null;if(d)d(v)}

async function ensurePlayer(){
  if(Online.hasPlayer()){
    const r=await Online.me();
    if(r.ok||Online.down(r))return true; // offline: let the next call show the message
    if(r.status===401){Online.forget();window.__h2hName='';signedOut=true}
  }
  if(done)return new Promise(res=>{const prev=done;done=v=>{prev(v);res(v)}});
  // signed out from another device (or the oldest of 3): offer the code first, not a brand-new player
  if(signedOut){signedOut=false;codeOnly=false;openCode('You were signed out on this device. Type your player code to get back in, or tap Back to make a new player.')}
  else{shown=[];rollNames();show('onName')}
  return new Promise(res=>{done=res});
}

/* a player with games on their account has played before: no first-time hints, even on a new phone */
function sawPlayer(p){if(p&&(p.w+p.l+p.d>0||(p.best&&(p.best.target||p.best.wood)))&&window.G&&G.tipsDone)G.tipsDone()}
window.OnlineUI={ensurePlayer,toast,serverDown,DOWN,esc,sawPlayer,openTag};

/* ---------- Head 2 Head list, match card, links ---------- */
document.head.insertAdjacentHTML('beforeend',`<style>
.onList{display:flex;flex-direction:column;gap:8px;max-height:52vh;overflow-y:auto;overscroll-behavior:contain}
.onList>*{flex:none}
.onRow{display:grid;grid-template-columns:1fr auto;gap:2px 10px;align-items:center;background:var(--panel);padding:12px 14px;text-align:left;cursor:pointer;border:0;color:var(--sand);font:600 14px var(--body);clip-path:none;min-height:0;text-transform:none;letter-spacing:0}
.onRow:focus-visible{outline:3px solid var(--sol);outline-offset:-3px}
.onRow.go{border-left:4px solid var(--sol);padding:14px 14px 14px 12px}
.onRow.go b{font-size:23px}
.onRow.quiet{background:rgba(18,50,71,.55);padding:9px 12px}
.onRow.quiet b{font-size:16px}
.onRow.quiet small{font-size:12px}
.onRow .onRm{grid-row:1/3;grid-column:3;clip-path:none;min-height:36px;padding:0 10px!important;background:none!important;color:var(--sea)!important;font:700 12px var(--body);text-transform:none;letter-spacing:0;border:1px solid rgba(126,202,201,.35)!important}
.onRow .onRm.sure{background:#F2A7A0!important;color:var(--navy)!important;border-color:transparent!important}
.onRow:has(.onRm){grid-template-columns:1fr auto auto}
.onSec{font:800 12px var(--disp);letter-spacing:1.4px;text-transform:uppercase;color:var(--sea);margin:6px 0 -2px}
.onSec:first-child{margin-top:0}
#onFinBtn{clip-path:none;min-height:40px;padding:0 12px!important;background:none!important;color:var(--sea)!important;border:1px dashed rgba(126,202,201,.4)!important;font:700 13px var(--body);text-transform:none;letter-spacing:0;text-align:left;display:flex;justify-content:space-between;align-items:center}
#onFin{display:grid;gap:6px}#onFin[hidden]{display:none}
.onMe{display:grid;grid-template-columns:1fr auto;align-items:center;gap:2px 10px;width:100%;clip-path:none;min-height:0;padding:10px 14px!important;background:var(--panel)!important;color:var(--sand)!important;text-align:left;text-transform:none;letter-spacing:0;border:0!important}
.onMe b{font:italic 900 20px/1 var(--disp);text-transform:uppercase}
.onMe small{grid-column:1;font:600 13px var(--body);color:rgba(236,229,221,.7)}
.onMe span.go{grid-row:1/3;grid-column:2;font:700 13px var(--body);color:var(--sea)}
.onRow b{font:italic 900 20px/1 var(--disp);text-transform:uppercase}
.onRow small{grid-column:1;color:rgba(236,229,221,.7);font:500 13px var(--body)}
.onRow .tag{grid-row:1/3;grid-column:2;font:800 12px var(--disp);letter-spacing:1px;text-transform:uppercase;padding:6px 8px;background:rgba(236,229,221,.12)}
.onRow .tag.go{background:var(--sol);color:var(--navy)}
.onVs{display:grid;gap:6px}
.onVs div{display:flex;justify-content:space-between;gap:10px;background:var(--panel);padding:12px 14px;font:600 15px var(--body)}
.onVs b{font:italic 900 20px/1 var(--disp);text-transform:uppercase}
</style>`);
document.body.insertAdjacentHTML('beforeend',`
<div class="ov" id="onMatches"><div class="card">
  <span class="kick">Your matches</span><h2>Head 2 Head</h2>
  <div id="onCard"></div>
  <div class="onList" id="onList"></div>
  <p id="onEmpty" hidden>No matches yet. Tap Challenge a friend on the home screen to send a friend a link.</p>
  <button class="link" id="onListBack">Back</button>
</div></div>
<div class="ov" id="onMatch"><div class="card">
  <span class="kick" id="omKick">Head 2 Head</span><h2 id="omT"></h2>
  <p id="omS"></p>
  <button id="omShare" hidden>Send to a friend</button>
  <button class="ghost" id="omFriend" hidden></button>
  <div class="onVs" id="omVs"></div>
  <button id="omPlay" hidden>Play your turn</button>
  <button id="omRetry" hidden>Try again</button>
  <button class="ghost" id="omCode" hidden>Use my player code</button>
  <button class="link" id="omList">Head 2 Head</button>
  <button class="link" id="omMenu">Home</button>
</div></div>`);

const MODE={pen:'Penalties',target:'Target',wood:'Woodwork'};
const coachName=id=>{const c=(window.G&&G.COACHES||[]).find(c=>c.id===id);return c?c.name:''};
const modeLabel=v=>v.mode==='target'&&v.coach?`Target vs Coach ${coachName(v.coach)}`:MODE[v.mode];
const meName=()=>window.__h2hName||'';
function resLine(v,r){
  if(!r)return'Still to play';
  if(v.mode==='target')return`${r.hits} hit${r.hits===1?'':'s'}`;
  if(v.mode==='wood')return r.finished?`Finished in ${r.shots} shots`:`Out of lives · ${r.prog} of 3`;
  return'';
}
function status(v){
  const opp=v.you===null?null:v.players[1-v.you];
  if(v.status==='done'){if(v.winner===-1)return{tag:'Draw'};return{tag:v.winner===v.you?'You won':'You lost'}}
  if(v.yourTurn)return{tag:'Your turn',go:true};
  if(!opp)return{tag:'Waiting'};
  return{tag:'Their turn'};
}
const others=v=>{const o=v.you===null?null:v.players[1-v.you];return o?o.name:'Waiting for a friend'};
const othersTag=v=>{const o=v.you===null?null:v.players[1-v.you];return o&&o.tag?`<span class="ntag">${esc(o.tag)}</span>`:''};
/* first send: a dare; once a friend has joined and it's their go: a nudge */
const shareText=v=>{const opp=v&&v.you!==null&&v.players[1-v.you];
  return opp&&!v.yourTurn&&v.status!=='done'?"It's your turn in our H2H on Sol SC Shootout:":"I bet you can't beat me Head 2 Head in Sol SC Shootout:"};
const shareUrl=v=>location.origin+v.link;
async function shareMatch(v){const r=await Online.share(shareUrl(v),shareText(v));if(r==='copied')toast('Link copied. Paste it in a text to your friend.');else if(r==='failed')toast('Copy this link: '+shareUrl(v))}
OnlineUI.shareMatch=shareMatch;
/* right after your go, open the share sheet by itself; if the phone blocks it, the yellow button is right there */
function autoShare(v){if(navigator.share)navigator.share({text:shareText(v),url:shareUrl(v)}).catch(()=>{})}

function hideAll(){if(codeOnly){codeOnly=false;done=null}for(const id of ['onMatches','onMatch','menu','penSel','tpSel','woodSel','end'])$(id)&&$(id).classList.remove('on')}
function showCard(v,msg){
  hideAll();cur=v;$('omCode').hidden=true;if($('omAlert'))$('omAlert').hidden=true;
  const st=status(v);
  $('omKick').textContent=modeLabel(v);
  $('omT').textContent=msg||(v.status==='done'?verdict(v):v.yourTurn?'Your turn':v.you===0&&!v.players[1]?'Waiting for a friend':'Their turn');
  const sub=v.status==='done'?(v.mode==='pen'?penScore(v):v.you!==null?resultSummary(v):''):v.yourTurn?'':v.you===0&&!v.players[1]?'Send the link so a friend can play.':`Waiting for ${others(v)}.`;
  $('omS').textContent=sub;
  $('omVs').innerHTML=[0,1].map(i=>{const p=v.players[i];if(!p&&v.mode==='pen'&&i===1)return'';const name=p?p.name:'Waiting for a friend',me=v.you===i?' (you)':'';
    const right=v.mode==='pen'?String(v.kicks[i].filter(Boolean).length):resLine(v,v.results[i]);
    const tg=p&&p.tag?`<span class="ntag">${esc(p.tag)}</span>`:'';
    return`<div><b>${esc(name)}${me}${tg}</b><span>${esc(right)}</span></div>`}).join('');
  $('omPlay').hidden=!(v.yourTurn&&window.OnlinePlay);
  $('omShare').hidden=!(v.you!==null&&v.status!=='done'&&(!v.players[1-v.you]||!v.yourTurn));
  const opp=v.you!==null&&v.players[1-v.you];
  $('omShare').textContent=opp?`Tell ${opp.name} it's their turn`:'Send to a friend';
  $('omRetry').hidden=true;
  const fo=v.you!==null&&v.status==='done'&&v.players[1-v.you];
  $('omFriend').hidden=!fo;$('omFriend').disabled=!!v.oppFriend;
  if(fo)$('omFriend').textContent=v.oppFriend?"You're friends":v.youAsked?`Waiting for ${fo.name} to add you too`:v.oppAsked?`${fo.name} added you. Add them back`:`Add ${fo.name} as a friend`;
  $('omFriend').disabled=!!(v.oppFriend||v.youAsked);
  $('onMatch').classList.add('on');
}
function showMsg(msg){
  hideAll();cur=null;$('omKick').textContent='Head 2 Head';$('omT').textContent=msg;$('omS').textContent='';$('omVs').innerHTML='';
  $('omPlay').hidden=true;$('omShare').hidden=true;$('omRetry').hidden=true;$('omFriend').hidden=true;$('omCode').hidden=true;$('onMatch').classList.add('on');
}
let cur=null;
/* someone else is in your seat: usually it's you, signed in on another device (like the Home Screen app) */
function showFull(id){
  showMsg('This match is full.');
  $('omS').textContent='Already in this match on another device or your Home Screen app? Open it there, or use your player code here.';
  $('omCode').hidden=false;
  $('omCode').onclick=()=>{$('onMatch').classList.remove('on');codeOnly=true;openCode();
    done=v=>{codeOnly=false;if(v)openMatch(id);else backHome()}};
}
$('omPlay').onclick=()=>cur&&play(cur);
$('omShare').onclick=()=>cur&&shareMatch(cur);
$('omList').onclick=()=>openList();
$('omMenu').onclick=()=>{$('onMatch').classList.remove('on');backHome()};
$('onListBack').onclick=()=>{$('onMatches').classList.remove('on');backHome()};
function backHome(){window.G&&G.goMenu?G.goMenu():$('menu').classList.add('on');refreshBadge(true)}

const whenReady=()=>new Promise(r=>{const t=()=>window.READY===1&&window.G&&G.S.ready?r():setTimeout(t,150);t()});
async function play(v){
  const P=window.OnlinePlay;
  if(!P)return showCard(v);
  hideAll();
  if(!(window.READY===1&&G.S.ready)){toast('Loading players…');await whenReady()}
  if(v.mode==='pen')P.startPen(v);else P.startSeeded(v);
}

async function openMatch(id){
  if(!await ensurePlayer())return backHome();
  let r=await Online.getMatch(id);
  if(r.status===404)return showMsg("This match expired or doesn't exist.");
  if(!r.ok)return showMsg(DOWN);
  let v=r.body.match;
  if(v.you===null){
    if(v.mode!=='pen'){
      if(v.players[1])return showFull(id);
      r=await Online.act(id,{action:'join'});
      if(r.status===409&&r.body.error==='full')return showFull(id);
      if(!r.ok)return showMsg(Online.down(r)?DOWN:"This match expired or doesn't exist.");
      v=r.body.match;
    }else if(v.players[1])return showFull(id);
    else if(!v.yourTurn)return showCard(v,`Waiting for ${v.players[0].name} to shoot first`);
  }
  if((v.yourTurn&&v.status!=='done')||replayDue(v))return play(v);
  showCard(v);
}

/* your turn first and loud, their turn quieter, finished tucked away behind one button */
let finOpen=false;
function renderList(ms){
  $('onEmpty').hidden=ms.length>0;
  const mine=v=>v.you===0&&!v.players[1]&&v.status!=='done';   // nobody joined yet: you can cancel it
  const row=(v,kind)=>{const st=status(v),vs=v.you!==null&&v.players[1-v.you]?`vs ${esc(others(v))}${othersTag(v)}`:"Nobody's joined yet";
    const rm=kind==='fin'?'<button class="onRm" data-rm="hide">Remove</button>':mine(v)?'<button class="onRm" data-rm="cancel">Cancel</button>':'';
    return`<div class="onRow ${kind==='go'?'go':'quiet'}" role="button" tabindex="0" data-id="${esc(v.id)}"><b>${esc(modeLabel(v))}</b><span class="tag ${st.go?'go':''}">${st.tag}</span><small>${vs}</small>${rm}</div>`};
  const go=ms.filter(v=>v.yourTurn&&v.status!=='done'),wait=ms.filter(v=>!v.yourTurn&&v.status!=='done'),fin=ms.filter(v=>v.status==='done');
  let h='';
  if(go.length)h+=`<p class="onSec">Your turn · ${go.length}</p>`+go.map(v=>row(v,'go')).join('');
  if(wait.length)h+=`<p class="onSec">Their turn · ${wait.length}</p>`+wait.map(v=>row(v,'wait')).join('');
  if(fin.length)h+=`<button id="onFinBtn" aria-expanded="${finOpen}">Finished (${fin.length})<span aria-hidden="true">${finOpen?'▴':'▾'}</span></button><div id="onFin"${finOpen?'':' hidden'}>${fin.map(v=>row(v,'fin')).join('')}</div>`;
  $('onList').innerHTML=h;
  const byId=id=>ms.find(v=>v.id===id);
  const openRow=v=>{if((v.yourTurn&&v.status!=='done')||replayDue(v))play(v);else showCard(v)};
  $('onList').onclick=async e=>{
    if(e.target.closest('#onFinBtn')){finOpen=!finOpen;return renderList(ms)}
    const rm=e.target.closest('.onRm'),r=e.target.closest('.onRow');if(!r)return;const v=byId(r.dataset.id);if(!v)return;
    if(!rm)return openRow(v);
    if(rm.dataset.rm==='cancel'&&!rm.classList.contains('sure')){rm.classList.add('sure');rm.textContent='Sure?';setTimeout(()=>{if(rm.isConnected){rm.classList.remove('sure');rm.textContent='Cancel'}},3000);return}
    rm.disabled=true;
    const res=await Online.act(v.id,{action:rm.dataset.rm});
    if(!res.ok&&res.status!==404){rm.disabled=false;return Online.down(res)?serverDown():toast("Couldn't change that match. Try again.")}
    toast(rm.dataset.rm==='hide'?'Removed from your list':'Match cancelled');
    renderList(ms.filter(x=>x.id!==v.id));
  };
  $('onList').onkeydown=e=>{const r=e.target.classList&&e.target.classList.contains('onRow')&&e.target;if(r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();const v=byId(r.dataset.id);if(v)openRow(v)}};
}
async function openList(){
  if(!await ensurePlayer())return backHome();
  const r=await Online.list();
  if(!r.ok){serverDown();return backHome()}
  hideAll();
  const p=r.body.player;window.__h2hName=p.name;lastPlayer=p;sawPlayer(p);
  $('onCard').innerHTML=`<button class="onMe" id="onMeBtn"><b>${esc(p.name)}${p.tag?`<span class="ntag">${esc(p.tag)}</span>`:''}</b><small>${p.w}–${p.l}–${p.d} (W–L–D)</small><span class="go">Profile ›</span></button>`;
  $('onMeBtn').onclick=()=>{$('onMatches').classList.remove('on');Profile.open()};
  renderList(r.body.matches);
  $('onMatches').classList.add('on');
  setBadge(r.body.matches.filter(v=>v.yourTurn&&v.status!=='done').length);
}
/* home screen Head 2 Head panel */
function renderPanel(p,waiting){
  const has=!!p;sawPlayer(p);
  $('h2hName').innerHTML=has?(window.Avatars?Avatars.html(p.av,30):'')+`<span class="h2hNm">${esc(p.name)}</span>`+(p.tag?`<span class="ntag">${esc(p.tag)}</span>`:''):'';
  fitName();
  $('h2hSub').textContent=has?'':'Make your player to play your friends';$('h2hSub').hidden=has;
  $('h2hAddTag').hidden=!has||!!p.tag;$('h2hRec').hidden=!has;$('h2hMake').hidden=has;$('h2hGo').hidden=!has;$('h2hWait').hidden=!has;$('h2hMore').hidden=!has;
  if(!has){closePick();renderHints(null,0);return}
  $('h2hW').textContent=p.w;$('h2hL').textContent=p.l;$('h2hD').textContent=p.d;
  $('h2hWaitT').textContent=waiting?`${waiting} match${waiting===1?'':'es'} waiting for you`:'No matches waiting · Your matches';
  $('h2hWait').classList.toggle('live',waiting>0);
  renderHints(p,waiting);
}
/* the two big home buttons: each opens its section, one open at a time */
function renderHints(p,waiting){
  const t=$('h2hHint');if(!t)return;
  t.textContent=!p?'Make your player':waiting?`${waiting} match${waiting===1?'':'es'} waiting for you`:`${p.w}W – ${p.l}L – ${p.d}D · Challenge a friend`;
  t.parentNode.classList.toggle('live',!!p&&waiting>0);
  $('h2hHintDot').hidden=!p||!waiting;
}
function soloHint(){const r=$('mrT');if(r&&$('soloHint'))$('soloHint').textContent=`3 games · ${r.textContent} vs CPU`}
const DRAWERS=[['openSolo','dSoloBody'],['openPass','dPassBody'],['openH2H','dH2HBody']];
function openDrawer(id){
  for(const [b,body] of DRAWERS){const on=b===id;$(body).hidden=!on;$(b).setAttribute('aria-expanded',String(on));$(b).setAttribute('aria-label',on?`Close ${$(b).querySelector('.dT').textContent}`:'')}
  if(id!=='openH2H')closePick();
}
for(const [b] of DRAWERS)$(b).onclick=()=>openDrawer($(b).getAttribute('aria-expanded')==='true'?null:b);
OnlineUI.openDrawer=openDrawer;
$('h2hAddTag').onclick=()=>openTag('home');
OnlineUI.tagged=p=>{lastPlayer=Object.assign({},lastPlayer||{},p);refreshBadge(true)};
function setBadge(n){if(lastPlayer)renderPanel(lastPlayer,n)}
let lastPlayer=null;
function closePick(){$('h2hPick').hidden=true;$('h2hGo').setAttribute('aria-expanded','false')}
let badgeAt=0;
async function refreshBadge(force){
  if(!Online.hasPlayer()){lastPlayer=null;window.__h2hName='';return renderPanel(null,0)}
  if(!force&&Date.now()-badgeAt<30000)return;badgeAt=Date.now();
  const r=await Online.list();if(!r.ok)return;
  window.__h2hName=r.body.player.name;lastPlayer=r.body.player;
  setBadge(r.body.matches.filter(v=>v.yourTurn&&v.status!=='done').length);
}

let creating=false;
async function createAndPlay(mode,coach,to){
  if(creating)return;creating=true;
  try{
    if(!await ensurePlayer())return backHome();
    const r=await Online.createMatch(mode,coach,to);
    if(!r.ok){backHome();return Online.down(r)?serverDown():toast('Something went wrong. Try again.')}
    if(!window.__h2hName){const m=await Online.me();if(m.ok)window.__h2hName=m.body.player.name}
    play(r.body.match);
  }finally{creating=false}
}

/* entry points: everything Head 2 Head starts from the home screen panel */
let h2hTarget=false;
$('h2hWait').onclick=()=>openList();
$('h2hMake').onclick=async()=>{if(await ensurePlayer()){refreshBadge(true);$('menu').classList.add('on')}else backHome()};
$('h2hGo').onclick=()=>{const open=$('h2hPick').hidden;$('h2hPick').hidden=!open;$('h2hGo').setAttribute('aria-expanded',String(open))};
let h2hTo=null;
function pickTarget(to){h2hTo=to||null;h2hTarget=true;$('menu').classList.remove('on');$('tpSel').querySelector('.kick').textContent='Head 2 Head';
  for(const cb of $('coaches').querySelectorAll('.cb'))cb.textContent='Send challenge';$('tpSel').classList.add('on')}
$('h2hPick').addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(!b)return;const m=b.dataset.mode;closePick();
  if(m!=='target'){$('menu').classList.remove('on');return createAndPlay(m)}
  h2hTo=null;h2hTarget=true;$('menu').classList.remove('on');$('tpSel').querySelector('.kick').textContent='Head 2 Head';
  for(const cb of $('coaches').querySelectorAll('.cb'))cb.textContent='Send challenge';
  $('tpSel').classList.add('on');
});
function leaveH2HTarget(){h2hTarget=false;h2hTo=null;$('tpSel').querySelector('.kick').textContent='Mode'}
for(const id of ['tpBack','goTp'])$(id).addEventListener('click',leaveH2HTarget,true);
$('coaches').addEventListener('click',e=>{
  if(!h2hTarget)return;
  const b=e.target.closest('[data-coach]');if(!b)return;
  e.stopPropagation();e.preventDefault();leaveH2HTarget();$('tpSel').classList.remove('on');
  const to=h2hTo;h2hTo=null;createAndPlay('target',b.dataset.coach,to);
},true);
new MutationObserver(()=>{if($('menu').classList.contains('on')){soloHint();refreshBadge()}}).observe($('menu'),{attributes:true,attributeFilter:['class']});

/* a link like /m/ABC123 arrives here as ?m=ABC123 */
const linkId=new URLSearchParams(location.search).get('m');
if(linkId){
  try{const u=new URL(location.href);u.searchParams.delete('m');history.replaceState(null,'',u.pathname+u.search+u.hash)}catch(e){}
  const go=()=>{if(window.READY===1)openMatch(linkId.toUpperCase());else setTimeout(go,150)};go();
}else{soloHint();refreshBadge()}


/* ---------- playing a Head 2 Head round in the game ---------- */
let pendingResult=null;
const verdict=v=>v.winner===-1?'Draw':v.winner===v.you?'You win!':'You lose';
function resultSummary(v){
  const me=v.results[v.you],opp=v.players[1-v.you],or=v.results[1-v.you];
  const mine=`You: ${resLine(v,me)}`;
  return or?`${mine} · ${opp.name}: ${resLine(v,or)}`:mine;
}
async function sendResult(){
  const {id,result}=pendingResult;
  $('omRetry').disabled=true;
  const r=await Online.act(id,{action:'result',result});
  $('omRetry').disabled=false;
  if(!r.ok&&(Online.down(r)||r.status===409&&r.body.error==='busy')){
    retryFn=null;showMsg("Can't send your score. Check your connection.");$('omRetry').hidden=false;return;
  }
  pendingResult=null;
  if(!r.ok){const g=await Online.getMatch(id);if(g.ok)return showCard(g.body.match);return showMsg("This match expired or doesn't exist.")}
  const v=r.body.match;
  if(v.status==='done'){showCard(v,verdict(v));$('omS').textContent=resultSummary(v);return}
  showCard(v,'Score sent');autoShare(v);if(window.Alerts)Alerts.offer();
  $('omS').textContent=v.players[1-v.you]?`Now ${v.players[1-v.you].name} has to beat it. ${resultSummary(v)}`:`${resultSummary(v)}. Send the link so a friend can try to beat it.`;
}
let retryFn=null;
$('omRetry').onclick=()=>{if(retryFn)retryFn();else if(pendingResult)sendResult()};

window.OnlinePlay={
  async startSeeded(v){
    hideAll();
    const r=await Online.act(v.id,{action:'start'});
    if(!r.ok){
      if(r.status===409&&r.body.error==='already_played'){const g=await Online.getMatch(v.id);if(g.ok){showCard(g.body.match);$('omS').textContent='You already started this round, so it counted as your go.'}return}
      if(Online.down(r)||r.body.error==='busy'){retryFn=()=>OnlinePlay.startSeeded(v);showMsg(DOWN);$('omRetry').hidden=false;return}
      return afterConflict(v.id);
    }
    retryFn=null;
    if(v.mode==='target'){const c=G.COACHES.find(c=>c.id===v.coach)||G.COACHES[0];G.TP.coach=c;G.setTargetImage(c.img);try{G.TP.best=+localStorage.getItem(c.key)||0}catch(e){G.TP.best=0}}
    else G.WD.pvp=false;
    G.start(v.mode,{id:v.id,mode:v.mode,seed:v.seed});
  },
  finish(result){
    const o=G.S.online;if(!o)return;
    pendingResult={id:o.id,result};
    sendResult();
  },
};

/* the player's name stays on one line on the Head 2 Head card: long names step down in size to fit */
function fitName(){const n=document.querySelector('#h2hName .h2hNm');if(!n||!n.offsetParent)return;n.style.fontSize='';
  for(let s=26;s>15&&n.scrollWidth>n.clientWidth+1;s--)n.style.fontSize=s+'px'}
addEventListener('resize',fitName);
new MutationObserver(fitName).observe(document.getElementById('openH2H')||document.body,{attributes:true,attributeFilter:['aria-expanded']});

/* replays: each finished kick of yours is shown once per device */
const SEEN='solShootSeen';
function seenMap(){try{return JSON.parse(localStorage.getItem(SEEN)||'{}')||{}}catch(e){return{}}}
function replayDue(v){const l=v&&v.mode==='pen'&&v.last;if(!l||v.you===null||l.by!==v.you)return null;return seenMap()[v.id]===l.n?null:l}
function markSeen(v){const m=seenMap();delete m[v.id];m[v.id]=v.last.n;const ks=Object.keys(m);while(ks.length>40)delete m[ks.shift()];try{localStorage.setItem(SEEN,JSON.stringify(m))}catch(e){}}
document.head.insertAdjacentHTML('beforeend',`<style>
#rpBar{position:fixed;left:50%;bottom:calc(22px + env(safe-area-inset-bottom));transform:translateX(-50%) translateY(12px);z-index:40;display:flex;align-items:center;gap:6px;padding:6px 6px 6px 14px;background:rgba(9,32,45,.92);border:2px solid var(--sol);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .2s,transform .2s,visibility .2s;white-space:nowrap}
#rpBar.on{opacity:1;visibility:visible;pointer-events:auto;transform:translateX(-50%)}
#rpBar .rpL{display:flex;align-items:center;gap:8px;font:italic 900 17px/1 var(--disp);text-transform:uppercase;color:var(--sand)}
#rpBar .rpL i{width:9px;height:9px;border-radius:50%;background:#ff4d4d;box-shadow:0 0 0 0 rgba(255,77,77,.6);animation:rpRec 1.2s infinite}
#rpBar .rpL small{font:700 12px var(--body);text-transform:none;font-style:normal;color:var(--sea)}
#rpSkip{clip-path:none;min-height:40px;padding:0 14px!important;background:var(--sol)!important;color:var(--navy)!important;font:italic 900 16px var(--disp);text-transform:uppercase}
@keyframes rpRec{70%{box-shadow:0 0 0 8px rgba(255,77,77,0)}100%{box-shadow:0 0 0 0 rgba(255,77,77,0)}}
@media (prefers-reduced-motion:reduce){#rpBar .rpL i{animation:none}}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<div id="rpBar" role="status"><span class="rpL"><i aria-hidden="true"></i>Replay <small>your last shot</small></span><button id="rpSkip">Skip ›</button></div>`);
$('rpSkip').onclick=()=>G.skipReplay();

/* in-game scoreboard shows opponents as initials + number: "Swift Hat Trick 9" -> "SH9" */
const shortName=n=>{const w=String(n).split(' ');return w.length<3?n:w[0][0]+w[1][0]+w[w.length-1]};
OnlineUI.shortName=shortName;

/* penalties: one move per visit — save the incoming shot, then take yours */
const penScore=v=>`${v.players[0]?v.players[0].name:'?'} ${v.kicks[0].filter(Boolean).length} – ${v.kicks[1].filter(Boolean).length} ${v.players[1]?v.players[1].name:'?'}`;
function failMove(again){retryFn=again;showMsg(DOWN);$('omRetry').hidden=false}
async function afterConflict(id){const g=await Online.getMatch(id);if(g.ok)showCard(g.body.match);else showMsg("This match expired or doesn't exist.")}
Object.assign(window.OnlinePlay,{
  startPen(v){
    hideAll();
    const me=v.you??1,names=[0,1].map(i=>i===me?'You':v.players[i]?shortName(v.players[i].name):'Your friend');
    const replay=replayDue(v);if(replay)markSeen(v);
    G.start('online',{id:v.id,mode:'pen',me,names,kicks:v.kicks,turn:v.incoming?1-me:me,view:v,replay});
  },
  replayStarted(){$('rpBar').classList.add('on')},
  afterReplay(){
    $('rpBar').classList.remove('on');
    const o=G.S.online,v=o.view;G.S.k=v.kicks.map(a=>a.slice());
    if(v.status==='done'){G.S.phase='over';showCard(v,verdict(v));$('omS').textContent=penScore(v);return}
    if(!v.yourTurn){G.S.phase='over';return showCard(v)}
    G.S.turn=v.incoming?1-o.me:o.me;G.startKick();
  },
  async shot(x,p){
    const o=G.S.online;
    const r=await Online.act(o.id,{action:'shot',x,p});
    if(!r.ok){if(Online.down(r)||r.body.error==='busy')return failMove(()=>OnlinePlay.shot(x,p));return afterConflict(o.id)}
    retryFn=null;const v=r.body.match;o.view=v;
    G.S.phase='over';
    showCard(v,'Shot sent');autoShare(v);if(window.Alerts)Alerts.offer();
    const opp=v.players[1-v.you];
    $('omS').textContent=opp?`${opp.name} is in goal next. You'll see if it went in when they dive.`:"Send the link. You'll see if it went in when your friend dives.";
  },
  async dive(k){
    const o=G.S.online;
    const r=await Online.act(o.id,{action:'dive',x:k.x,y:k.y});
    if(!r.ok){if(Online.down(r)||r.body.error==='busy')return failMove(()=>{$('onMatch').classList.remove('on');OnlinePlay.dive(k)});return afterConflict(o.id)}
    retryFn=null;o.view=r.body.match;
    const kk=r.body.kick;G.S.shot=G.makeShot(kk.x,kk.p);G.S.srvGoal=kk.goal;
    G.playKick(k);
  },
  next(){
    const o=G.S.online,v=o.view;G.S.srvGoal=null;
    if(!v||v.status==='done'){G.S.phase='over';showCard(v,verdict(v));$('omS').textContent=penScore(v);return}
    G.S.turn=o.me;G.startKick();
  },
});

$('omFriend').onclick=async()=>{
  if(!cur||cur.oppFriend||cur.youAsked)return;$('omFriend').disabled=true;
  const r=await Online.friendAct({action:'match',matchId:cur.id});
  if(r.ok&&r.body.pending){cur.youAsked=true;$('omFriend').textContent=`Waiting for ${others(cur)} to add you too`;return}
  if(r.ok){cur.oppFriend=true;$('omFriend').textContent="You're friends";return}
  $('omFriend').disabled=false;if(Online.down(r))serverDown();else toast("Couldn't add this friend.");
};
Object.assign(OnlineUI,{pickTarget,openMatch,openList,createAndPlay,refreshBadge,showCard,backHome,status});

})();
