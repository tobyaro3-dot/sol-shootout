/* Leaderboards and friends. Uses Online (online.js), OnlineUI (online-ui.js) and the game's G hooks. */
(function(){
const $=id=>document.getElementById(id);

/* solo Target/Woodwork rounds: ask the server for a seed so the round counts; fall back to a local round fast */
window.OnlineRound={
  enabled:()=>Online.hasPlayer(),
  async begin(mode,coach){
    const r=await Promise.race([Online.round(mode,coach),new Promise(res=>setTimeout(()=>res({ok:false}),2500))]);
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
.lbTabs,.lbSw{display:grid;gap:4px}
.lbTabs{grid-template-columns:repeat(3,1fr)}
.lbSw{grid-template-columns:1fr 1fr}
.lbTabs button,.lbSw button{clip-path:none;min-height:40px;padding:0 6px!important;text-align:center;background:var(--panel)!important;color:var(--sand)!important;font:italic 900 15px var(--disp);text-transform:uppercase;letter-spacing:.3px}
.lbTabs button[aria-pressed="true"]{background:var(--sol)!important;color:var(--navy)!important}
.lbSw button{min-height:34px;font:700 13px var(--body);font-style:normal;text-transform:none}
.lbSw button[aria-pressed="true"]{background:var(--sand)!important;color:var(--navy)!important}
#lbRows{display:grid;gap:4px;max-height:44vh;overflow-y:auto}
.lbRow{display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:8px;background:var(--panel);padding:9px 12px;font:600 14px var(--body)}
.lbRow .lbN{font:italic 900 20px/1 var(--disp);color:var(--sea)}
.lbRow .lbP{font:italic 900 17px/1.1 var(--disp);text-transform:uppercase;overflow-wrap:anywhere}
.lbRow .lbV{font:700 14px var(--body);white-space:nowrap}
.lbRow:first-child .lbN{color:var(--sol)}
.lbRow.me{background:var(--sol);color:var(--navy)}.lbRow.me .lbN{color:var(--navy)}
.lbGap{text-align:center;color:var(--sea);font:700 14px var(--body);letter-spacing:4px}
.lbEmpty{color:rgba(236,229,221,.75);font:500 15px var(--body);padding:10px 2px}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<div class="ov" id="lbScreen"><div class="card">
  <span class="kick">Head 2 Head</span><h2>Leaderboards</h2>
  <div class="lbTabs" role="group" aria-label="Board"><button data-b="target" aria-pressed="true">Target</button><button data-b="wood" aria-pressed="false">Woodwork</button><button data-b="h2h" aria-pressed="false">Head 2 Head</button></div>
  <div class="lbSw" role="group" aria-label="Period"><button data-p="week" aria-pressed="true">This week</button><button data-p="all" aria-pressed="false">All time</button></div>
  <div class="lbSw" role="group" aria-label="Who"><button data-v="everyone" aria-pressed="true">Everyone</button><button data-v="friends" aria-pressed="false">Friends</button></div>
  <div id="lbRows" aria-live="polite"></div>
  <button class="link" id="lbBack">Back</button>
</div></div>`);
const st={b:'target',p:'week',v:'everyone'},UNIT={target:['hit','hits'],wood:['shot','shots'],h2h:['win','wins']};
const val=n=>`${n} ${UNIT[st.b][n===1?0:1]}`;
const rowH=r=>`<div class="lbRow${r.me?' me':''}"><span class="lbN">${r.rank}</span><span class="lbP">${esc(r.name)}${r.tag?`<span class="ntag">${esc(r.tag)}</span>`:''}</span><span class="lbV">${val(r.value)}</span></div>`;
let seq=0;
async function load(){
  const my=++seq;$('lbRows').innerHTML='<p class="lbEmpty">Loading…</p>';
  const r=await Online.board(st.b,st.p,st.v);if(my!==seq)return;
  if(!r.ok){$('lbRows').innerHTML=`<p class="lbEmpty">${esc(OnlineUI.DOWN)}</p>`;return}
  const {rows,me,above}=r.body;
  if(!rows.length){$('lbRows').innerHTML='<p class="lbEmpty">No scores yet. Play a round to get on the board.</p>';return}
  let h=rows.map(rowH).join('');
  if(me&&!rows.some(x=>x.me)){h+='<div class="lbGap">· · ·</div>'+(above?rowH(above):'')+rowH({rank:me.rank,name:window.__h2hName||'You',value:me.value,me:true})}
  if(!me)h+='<p class="lbEmpty">Play a round to get on the board.</p>';
  $('lbRows').innerHTML=h;
}
for(const g of ['b','p','v'])$('lbScreen').querySelectorAll(`[data-${g}]`).forEach(btn=>btn.onclick=()=>{
  st[g]=btn.dataset[g];$('lbScreen').querySelectorAll(`[data-${g}]`).forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));load()});
function open(){for(const id of ['menu','onMatches','onMatch'])$(id).classList.remove('on');$('lbScreen').classList.add('on');load()}
$('lbBack').onclick=()=>{$('lbScreen').classList.remove('on');OnlineUI.backHome()};
$('h2hBoards').onclick=async()=>{if(await OnlineUI.ensurePlayer())open();else OnlineUI.backHome()};
window.Boards={open,load};
})();
