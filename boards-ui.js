/* Leaderboards and friends. Uses Online (online.js), OnlineUI (online-ui.js) and the game's G hooks. */
(function(){
const $=id=>document.getElementById(id);

/* solo Target/Woodwork rounds: ask the server for a seed so the round counts; fall back to a local round fast */
document.head.insertAdjacentHTML('beforeend',`<style>
#grBar{position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);z-index:40;padding:12px 18px;background:rgba(9,32,45,.92);border:2px solid var(--sea);color:var(--sand);font:italic 900 18px var(--disp);text-transform:uppercase;opacity:0;visibility:hidden;transition:opacity .2s,visibility .2s;pointer-events:none}
#grBar.on{opacity:1;visibility:visible}
</style>`);
document.body.insertAdjacentHTML('beforeend','<div id="grBar" role="status">Getting your round…</div>');
window.OnlineRound={
  enabled:()=>Online.hasPlayer(),
  async begin(mode,coach){
    const note=setTimeout(()=>$('grBar').classList.add('on'),300);   // only if it takes a moment
    const r=await Promise.race([Online.round(mode,coach),new Promise(res=>setTimeout(()=>res({ok:false}),2500))]);
    clearTimeout(note);$('grBar').classList.remove('on');
    return r.ok&&r.body.round?{id:r.body.round.id,mode,seed:r.body.round.seed,solo:true}:false;
  },
  async finish(result){
    const o=G.S.online;if(!o||!o.solo)return;
    for(let i=0;i<2;i++){                                   // one quiet retry; the server ignores a repeat
      const r=await Online.roundResult(o.id,result);
      if(r.ok){if(r.body.week)OnlineUI.toast(`#${r.body.week.rank} this week`);return}
      if(!Online.down(r))return;
    }
  },
};
})();

/* ---------- leaderboard screen ---------- */
(function(){
const $=id=>document.getElementById(id),esc=s=>OnlineUI.esc(s);
document.head.insertAdjacentHTML('beforeend',`<style>
.lbTabs{display:grid;grid-template-columns:repeat(3,1fr);border-bottom:1px solid rgba(126,202,201,.22)}
.lbTabs button{clip-path:none;min-height:40px;padding:0 4px!important;background:none!important;color:rgba(236,229,221,.6)!important;font:italic 900 16px var(--disp);text-transform:uppercase;letter-spacing:.3px;border:0!important;border-bottom:3px solid transparent!important;margin-bottom:-1px}
.lbTabs button[aria-pressed="true"]{color:var(--sol)!important;border-bottom-color:var(--sol)!important}
.lbFilters{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.lbSw{display:grid;grid-template-columns:1fr 1fr;border:1px solid rgba(126,202,201,.3);padding:2px;gap:2px}
.lbSw button{clip-path:none;min-height:30px;text-align:center;justify-content:center;padding:0 4px!important;background:none!important;color:rgba(236,229,221,.75)!important;font:700 12px var(--body);text-transform:none;letter-spacing:0;border:0!important}
.lbSw button[aria-pressed="true"]{background:var(--sand)!important;color:var(--navy)!important}
#lbRows{display:flex;flex-direction:column;gap:3px;max-height:50vh;overflow-y:auto;overscroll-behavior:contain}
#lbRows>*{flex:none}
.lbRow{display:grid;grid-template-columns:26px 26px 1fr auto;align-items:center;gap:8px;background:var(--panel);padding:8px 12px;font:600 13px var(--body)}
.lbRow .av{border-radius:50%}
.lbRow .lbN{font:italic 900 16px/1 var(--disp);color:var(--sea)}
.lbRow .lbP{font:italic 900 15px/1.1 var(--disp);text-transform:uppercase;overflow-wrap:anywhere}
.lbRow .lbP .ntag{font-size:11px;padding:2px 6px 1px}
.lbRow .lbV{font:700 13px var(--body);white-space:nowrap}
.lbRow:first-child .lbN{color:var(--sol)}
.lbRow.me{background:var(--sol);color:var(--navy)}.lbRow.me .lbN{color:var(--navy)}
.lbGap{text-align:center;color:var(--sea);font:700 12px var(--body);letter-spacing:4px;line-height:1}
.lbEmpty{color:rgba(236,229,221,.75);font:500 14px var(--body);padding:6px 2px;margin:0}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<div class="ov" id="lbScreen"><div class="card">
  <span class="kick">Head 2 Head</span><h2>Leaderboards</h2>
  <div class="lbTabs" role="group" aria-label="Board"><button data-b="target" aria-pressed="true">Target</button><button data-b="wood" aria-pressed="false">Woodwork</button><button data-b="pen" aria-pressed="false">Penalties</button></div>
  <div class="lbFilters">
  <div class="lbSw" role="group" aria-label="Period"><button data-p="week" aria-pressed="true">This week</button><button data-p="all" aria-pressed="false">All time</button></div>
  <div class="lbSw" role="group" aria-label="Who"><button data-v="everyone" aria-pressed="true">Everyone</button><button data-v="friends" aria-pressed="false">Friends</button></div>
  </div>
  <div id="lbRows" aria-live="polite"></div>
  <button class="link" id="lbBack">Back</button>
</div></div>`);
const st={b:'target',p:'week',v:'everyone'},UNIT={target:['hit','hits'],wood:['shot','shots'],pen:['win','wins']};
const val=n=>`${n} ${UNIT[st.b][n===1?0:1]}`;
const rowH=r=>`<div class="lbRow${r.me?' me':''}"><span class="lbN">${r.rank}</span>${Avatars.html(r.av,26)}<span class="lbP">${esc(r.name)}${r.tag?`<span class="ntag">${esc(r.tag)}</span>`:''}</span><span class="lbV">${val(r.value)}</span></div>`;
let seq=0;const cache={};   // a board you just looked at is reused for 20 s
async function load(){
  const my=++seq,k=st.b+st.p+st.v,c=cache[k];$('lbRows').innerHTML='<p class="lbEmpty">Loading…</p>';
  const r=c&&Date.now()-c.t<20000?c.r:await Online.board(st.b,st.p,st.v);if(my!==seq)return;
  if(r.ok)cache[k]={t:Date.now(),r};
  if(!r.ok){$('lbRows').innerHTML=`<p class="lbEmpty">${esc(OnlineUI.DOWN)}</p>`;return}
  const {rows,me,above}=r.body;
  if(!rows.length){$('lbRows').innerHTML='<p class="lbEmpty">No scores yet. Play a round to get on the board.</p>';return}
  let h=rows.map(rowH).join('');
  if(me&&!rows.some(x=>x.me)){const first=above||me;
    h+=(first.rank>rows.length+1?'<div class="lbGap">· · ·</div>':'')+(above?rowH(above):'')+rowH({rank:me.rank,name:me.name||window.__h2hName||'You',tag:me.tag,av:me.av,value:me.value,me:true})}
  if(!me)h+=`<p class="lbEmpty">${st.b==='pen'?'Win a penalties match to get on the board.':'Play a round to get on the board.'}</p>`;
  $('lbRows').innerHTML=h;
}
for(const g of ['b','p','v'])$('lbScreen').querySelectorAll(`[data-${g}]`).forEach(btn=>btn.onclick=()=>{
  st[g]=btn.dataset[g];$('lbScreen').querySelectorAll(`[data-${g}]`).forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));load()});
function open(){for(const id of ['menu','onMatches','onMatch'])$(id).classList.remove('on');$('lbScreen').classList.add('on');load()}
$('lbBack').onclick=()=>{$('lbScreen').classList.remove('on');OnlineUI.backHome()};
$('h2hBoards').onclick=async()=>{if(await OnlineUI.ensurePlayer())open();else OnlineUI.backHome()};
window.Boards={open,load};
})();

/* ---------- friends screen and friend links ---------- */
(function(){
const $=id=>document.getElementById(id),esc=s=>OnlineUI.esc(s),toast=m=>OnlineUI.toast(m);
document.head.insertAdjacentHTML('beforeend',`<style>
#frList{display:grid;gap:6px;max-height:40vh;overflow-y:auto}
.frRow{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:6px;background:var(--panel);padding:10px 12px}
.frRow b{font:italic 900 17px/1.1 var(--disp);text-transform:uppercase;overflow-wrap:anywhere}
.frRow button{clip-path:none;min-height:40px;padding:0 12px!important;font:italic 900 14px var(--disp);text-transform:uppercase}
.frRow .frChal{background:var(--sol)!important;color:var(--navy)!important}
.frRow .frRm{background:transparent!important;color:var(--sea)!important;border:1px solid rgba(126,202,201,.4)!important}
#frPick{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}#frPick[hidden]{display:none}
#frPick button{clip-path:none;min-height:46px;text-align:center;padding:0 4px!important;font:italic 900 16px var(--disp);text-transform:uppercase}
.frEmpty{color:rgba(236,229,221,.75);font:500 15px var(--body)}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<div class="ov" id="frScreen"><div class="card">
  <span class="kick">Head 2 Head</span><h2>Friends</h2>
  <div id="frList"></div>
  <p id="frWho" hidden></p>
  <div id="frPick" hidden><button data-mode="pen">Penalties</button><button data-mode="target">Target</button><button data-mode="wood">Woodwork</button></div>
  <button id="frAdd">Add a friend</button>
  <button class="link" id="frNew">New friend link</button>
  <button class="link" id="frBack">Back</button>
</div></div>`);
let friends=[],link=null,chal=null;
async function load(){
  $('frPick').hidden=true;$('frWho').hidden=true;chal=null;
  $('frList').innerHTML='<p class="frEmpty">Loading…</p>';
  const r=await Online.friends();
  if(!r.ok){$('frList').innerHTML=`<p class="frEmpty">${esc(OnlineUI.DOWN)}</p>`;return}
  friends=r.body.friends;link=r.body.link;
  $('frList').innerHTML=friends.length?friends.map((f,i)=>`<div class="frRow" data-i="${i}"><b>${esc(f.name)}${f.tag?`<span class="ntag">${esc(f.tag)}</span>`:''}</b><button class="frChal">Challenge</button><button class="frRm">Remove</button></div>`).join('')
    :'<p class="frEmpty">No friends yet. Tap Add a friend to text your friend link, or add someone after you play them.</p>';
}
$('frList').addEventListener('click',async e=>{
  const row=e.target.closest('.frRow');if(!row)return;const f=friends[+row.dataset.i];
  if(e.target.closest('.frChal')){chal=f;$('frWho').textContent=`Challenge ${f.name} to:`;$('frWho').hidden=false;$('frPick').hidden=false;return}
  if(e.target.closest('.frRm')){const r=await Online.friendAct({action:'remove',id:f.id});if(r.ok){toast(`Removed ${f.name}`);load()}else OnlineUI.serverDown()}
});
$('frPick').addEventListener('click',e=>{
  const b=e.target.closest('[data-mode]');if(!b||!chal)return;const to=chal.id;$('frScreen').classList.remove('on');
  if(b.dataset.mode==='target')return OnlineUI.pickTarget(to);
  OnlineUI.createAndPlay(b.dataset.mode,undefined,to);
});
$('frAdd').onclick=async()=>{
  if(!link){const r=await Online.friends();if(!r.ok)return OnlineUI.serverDown();link=r.body.link}
  const url=location.origin+link,res=await Online.share(url,'Add me on Sol SC Shootout:');
  if(res==='copied')toast('Friend link copied. Paste it in a text to your friend.');else if(res==='failed')toast('Copy this link: '+url);
};
$('frNew').onclick=async()=>{const r=await Online.friendAct({action:'newlink'});if(!r.ok)return OnlineUI.serverDown();link=r.body.link;toast('New friend link made. Old links stop working.')};
$('frBack').onclick=()=>{$('frScreen').classList.remove('on');OnlineUI.backHome()};
async function openFriends(){
  if(!await OnlineUI.ensurePlayer())return OnlineUI.backHome();
  for(const id of ['menu','onMatches','onMatch','lbScreen'])$(id).classList.remove('on');
  $('frScreen').classList.add('on');load();
}
$('h2hFriends').onclick=openFriends;

/* a friend link like /f/ABCD2345 arrives here as ?f=ABCD2345 */
const code=new URLSearchParams(location.search).get('f');
if(code){
  try{const u=new URL(location.href);u.searchParams.delete('f');history.replaceState(null,'',u.pathname+u.search+u.hash)}catch(e){}
  const go=async()=>{
    if(window.READY!==1)return setTimeout(go,150);
    if(!await OnlineUI.ensurePlayer())return OnlineUI.backHome();
    const r=await Online.friendAct({action:'link',code});
    OnlineUI.backHome();
    if(r.ok)toast(`You and ${r.body.friend.name} are friends`);
    else if(r.body.error==='own_link')toast("That's your own friend link");
    else if(r.body.error==='link_dead')toast('This link no longer works');
    else OnlineUI.serverDown();
  };go();
}
Object.assign(window.Boards||(window.Boards={}),{openFriends});
})();
