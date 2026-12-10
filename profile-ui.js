/* Player profile: your stats, your player code, and the devices you're signed in on.
   Opens when you tap your name on the Head 2 Head card. Uses Online (online.js) and OnlineUI (online-ui.js). */
(function(){
const $=id=>document.getElementById(id),esc=s=>OnlineUI.esc(s);
document.head.insertAdjacentHTML('beforeend',`<style>
#h2hName{cursor:pointer}
#h2hName:not(:empty)::after{content:' ›';font-style:normal;opacity:.6}
#h2hName:focus-visible{outline:3px solid var(--navy);outline-offset:3px}
.pfTop{display:grid;grid-template-columns:72px 1fr;gap:14px;align-items:center}
.pfAv{width:72px;height:72px;border-radius:50%;background:var(--navy);border:3px solid var(--sea);display:grid;place-items:center;overflow:hidden}
.pfAv img{width:56px;height:56px;object-fit:contain}
#pfName{color:var(--sand);font:italic 900 24px/1 var(--disp);text-transform:uppercase;overflow-wrap:anywhere;margin:0}
#pfName .ntag{font-size:12px}
#pfTagBtn{justify-self:start;padding:6px 0;min-height:32px}
.pfStats{display:grid;gap:4px;margin:4px 0 0}
.pfRow{display:grid;grid-template-columns:1fr auto;align-items:center;gap:10px;background:var(--panel);padding:10px 12px}
.pfRow dt{font:700 13px var(--body);color:var(--sea);text-transform:uppercase;letter-spacing:.6px}
.pfRow dd{margin:0;font:italic 900 19px/1 var(--disp);text-transform:uppercase;text-align:right}
.pfRow dd small{font:600 12px var(--body);font-style:normal;text-transform:none;color:rgba(236,229,221,.7);margin-left:4px}
.pfDevs{border-top:1px solid rgba(126,202,201,.25);padding-top:12px;display:grid;gap:8px}
#pfDev{font:600 15px var(--body);margin:0}
#pfCode,#pfAsk{background:var(--panel);padding:12px;display:grid;gap:8px}
#pfCode[hidden],#pfAsk[hidden]{display:none}
#pfCode p,#pfAsk p{margin:0;font:500 14px/1.35 var(--body)}
.pfBtns{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#pfOut{color:#F2A7A0!important}
</style>`);
document.body.insertAdjacentHTML('beforeend',`<div class="ov" id="pfScreen"><div class="card">
  <span class="kick">Head 2 Head</span><h2>Your profile</h2>
  <div class="pfTop"><div class="pfAv"><img src="crest.png" alt="Sol SC crest"></div>
    <div style="display:grid;gap:2px;min-width:0"><p id="pfName"></p><button class="link" id="pfTagBtn"></button></div></div>
  <dl class="pfStats">
    <div class="pfRow"><dt>Head 2 Head</dt><dd id="pfH2H"></dd></div>
    <div class="pfRow"><dt>Vs CPU</dt><dd id="pfCpu"></dd></div>
    <div class="pfRow"><dt>Target best</dt><dd id="pfTarget"></dd></div>
    <div class="pfRow"><dt>Woodwork best</dt><dd id="pfWood"></dd></div>
    <div class="pfRow"><dt>This week</dt><dd id="pfWeek"></dd></div>
  </dl>
  <div class="pfDevs">
    <p id="pfDev" aria-live="polite"></p>
    <button class="ghost" id="pfShow">Show my code</button>
    <div id="pfCode" hidden><p>Your player code. Use it to sign in on another phone, tablet or browser.</p><div class="onCodeBig" id="pfCodeBig"></div><p>Screenshot it or ask a parent to save it.</p><button class="link" id="pfNewCode">Get a new code</button></div>
    <button class="ghost" id="pfOthers" hidden>Sign out other devices</button>
    <div id="pfAsk" hidden role="alertdialog" aria-labelledby="pfAskT"><p id="pfAskT"></p><div class="pfBtns"><button id="pfYes"></button><button class="ghost" id="pfNo">Cancel</button></div></div>
    <button class="link" id="pfOut">Sign out of this device</button>
  </div>
  <p class="onMsg" id="pfMsg"></p>
  <button class="link" id="pfBack">Back</button>
</div></div>`);

const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
const cpuRec=()=>{try{const r=JSON.parse(localStorage.getItem('solShootRec')||'null');return r?{w:r.w|0,l:r.l|0}:{w:0,l:0}}catch(e){return{w:0,l:0}}};
let data=null,ask=null,busy=false;

function render(){
  const p=data.player;
  $('pfName').innerHTML=esc(p.name)+(p.tag?`<span class="ntag">${esc(p.tag)}</span>`:'');
  $('pfTagBtn').textContent=p.tag?'Change name tag':'+ Add name tag';
  $('pfH2H').textContent=`${p.w}W · ${p.l}L · ${p.d}D`;
  const c=cpuRec();$('pfCpu').innerHTML=`${c.w}W · ${c.l}L<small>this phone</small>`;
  $('pfTarget').textContent=p.best.target?plural(p.best.target,'hit','hits'):'–';
  $('pfWood').textContent=p.best.wood?plural(p.best.wood,'shot','shots'):'–';
  const w=data.week||{},bits=[['Target',w.target],['Woodwork',w.wood],['Penalties',w.pen]].filter(x=>x[1]);
  $('pfWeek').innerHTML=bits.length?bits.map(([k,r])=>`#${r}<small>${k}</small>`).join(' '):'–';
  $('pfDev').textContent=`Signed in on ${plural(data.devices,'device','devices')}`;
  $('pfOthers').hidden=data.devices<2;
  $('pfCodeBig').textContent=data.code;
}
function closeAsk(){ask=null;$('pfAsk').hidden=true}
function openAsk(kind){
  ask=kind;$('pfAsk').hidden=false;if(kind!=='code'){$('pfCode').hidden=true;$('pfShow').textContent='Show my code'}
  if(kind==='code'){$('pfAskT').textContent='Get a new code? Your old code will stop working. Devices already signed in stay signed in.';$('pfYes').textContent='Get new code'}
  else if(kind==='others'){const n=data.devices-1;
    $('pfAskT').textContent=`Sign out your ${n===1?'other device':`${n} other devices`}? They'll need your player code to get back in.`;
    $('pfYes').textContent='Sign them out';}
  else{$('pfAskT').innerHTML=`Save your player code first: <b class="onCodeBig" style="display:block;margin:6px 0">${esc(data.code)}</b>You'll need it to get back in on this device.`;
    $('pfYes').textContent='Sign me out';}
  $('pfYes').focus();
}

async function load(){
  $('pfMsg').textContent='';$('pfDev').textContent='';
  const r=await Online.api('GET','/api/player?profile=1');
  if(r.status===401)return lostSignIn();
  if(!r.ok){$('pfMsg').textContent=OnlineUI.DOWN;return}
  data=r.body;render();
}
async function open(){
  if(!await OnlineUI.ensurePlayer())return OnlineUI.backHome();
  for(const id of ['menu','onMatches','onMatch'])$(id).classList.remove('on');
  closeAsk();$('pfCode').hidden=true;$('pfShow').textContent='Show my code';
  $('pfScreen').classList.add('on');await load();
}
function close(){$('pfScreen').classList.remove('on')}
/* this device was signed out elsewhere: the setup flow explains and offers the code */
async function lostSignIn(){close();if(await OnlineUI.ensurePlayer())open();else OnlineUI.backHome()}

$('pfBack').onclick=()=>{close();OnlineUI.backHome()};
$('pfShow').onclick=()=>{if(!data)return;const show=$('pfCode').hidden;closeAsk();$('pfCode').hidden=!show;$('pfShow').textContent=show?'Hide my code':'Show my code'};
$('pfOthers').onclick=()=>data&&openAsk('others');
$('pfOut').onclick=()=>data&&openAsk('me');
$('pfNewCode').onclick=()=>data&&openAsk('code');
$('pfNo').onclick=closeAsk;
$('pfYes').onclick=async()=>{
  if(busy||!ask)return;busy=true;const kind=ask;
  const r=await Online.api('POST','/api/player',{action:kind==='others'?'signout_others':kind==='code'?'newcode':'signout'});busy=false;
  if(kind==='code'&&r.ok){closeAsk();data.code=r.body.code;render();$('pfCode').hidden=false;$('pfShow').textContent='Hide my code';return OnlineUI.toast('New code ready. Save it!')}
  if(kind==='me'&&(r.ok||r.status===401)){Online.forget();close();OnlineUI.backHome();return OnlineUI.toast('Signed out of this device')}
  if(r.status===401)return lostSignIn();
  if(!r.ok){$('pfMsg').textContent=r.status===429?'Too many tries. Wait a minute and try again.':OnlineUI.DOWN;return}
  closeAsk();data.devices=r.body.devices;render();OnlineUI.toast('Other devices signed out');
};
$('pfTagBtn').onclick=()=>{if(!data)return;close();OnlineUI.openTag('profile',!!data.player.tag)};
const nm=$('h2hName');nm.setAttribute('role','button');nm.tabIndex=0;nm.title='Open your profile';
nm.onclick=()=>{if(nm.textContent)open()};
nm.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();nm.onclick()}};
$('profBtn').onclick=()=>open();
window.Profile={open};
})();
