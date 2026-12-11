/* "Your turn" alerts on this device (Web Push). The service worker is sw.js; the server side is lib/push.mjs.
   On iPhone, alerts only work once the game is added to the Home Screen and opened from there. */
(function(){
const $=id=>document.getElementById(id);
const ASKED='solShootAlertAsk';
const supported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const ua=navigator.userAgent,ios=()=>/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);   // iPads say Mac
const inApp=()=>/FBAN|FBAV|Instagram|Line\/|WhatsApp|Snapchat|TikTok/i.test(ua);
const iosSafari=()=>ios()&&!navigator.standalone&&!inApp();
let key;   // the server's public key; null means alerts aren't set up yet
async function serverKey(){if(key===undefined){const r=await Online.api('GET','/api/push');if(!r.ok)return null;key=r.body.key}return key}   // only a real answer is remembered
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

function b64(s){const p='='.repeat((4-s.length%4)%4),raw=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
const ready=()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(()=>no(new Error('no worker')),5000))]);
async function current(){try{const reg=await ready();return await reg.pushManager.getSubscription()}catch(e){return null}}
const same=(sub,k)=>{try{const a=new Uint8Array(sub.options.applicationServerKey),b=b64(k);return a.length===b.length&&a.every((x,i)=>x===b[i])}catch(e){return true}};

/* 'on' | 'off' | 'blocked' | 'install' (iPhone in Safari) | 'unsupported' | 'unavailable' (server not set up) */
async function state(){
  if(!await serverKey())return'unavailable';   // alerts not switched on for the game: show nothing
  if(!supported())return iosSafari()?'install':'unsupported';
  if(Notification.permission==='denied')return'blocked';
  return Notification.permission==='granted'&&await current()?'on':'off';
}
async function turnOn(){
  try{
    const perm=await Notification.requestPermission();   // must run straight from a tap
    if(perm!=='granted')return perm==='denied'?'blocked':'off';
    const k=await serverKey();if(!k)return'unavailable';
    const reg=await ready();
    let sub=await reg.pushManager.getSubscription();
    if(sub&&!same(sub,k)){await sub.unsubscribe().catch(()=>{});sub=null}   // made with an old key: start over
    sub=sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(k)});
    const r=await Online.api('POST','/api/push',{sub:sub.toJSON()});
    return r.ok?'on':'off';
  }catch(e){return'off'}   // some browsers have push turned off; never leave the button stuck
}
async function turnOff(){
  try{
    const sub=await current();if(!sub)return'off';
    await Online.api('POST','/api/push',{action:'off',endpoint:sub.endpoint});
    await sub.unsubscribe().catch(()=>{});
  }catch(e){}
  return'off';
}
/* the browser and the server can disagree (pruned, cleaned up, another player on this device): re-send it */
async function resync(){const sub=await current();if(sub)await Online.api('POST','/api/push',{sub:sub.toJSON()}).catch(()=>{})}

/* one-time offer on the match card after you take a turn */
document.head.insertAdjacentHTML('beforeend',`<style>
#omAlert{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:8px;background:var(--panel);padding:10px 12px;border-left:3px solid var(--sea)}
#omAlert[hidden]{display:none}
#omAlert p{margin:0;font:600 14px/1.3 var(--body)}
#omAlert button{clip-path:none;min-height:36px;padding:0 12px!important;font:800 13px var(--body);text-transform:none;letter-spacing:0}
#omAlertNo{background:none!important;color:var(--sea)!important}
.pfAlert{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px}
.pfAlert span{font:600 15px var(--body)}
#pfAlert{clip-path:none;min-height:36px;padding:0 12px!important;font:800 13px var(--body);text-transform:none;letter-spacing:0}
#pfAlert[hidden]{display:none}
#omAlert[hidden],.pfAlert[hidden]{display:none}
#pfAlertNote{margin:0;font:500 13px/1.35 var(--body);color:rgba(236,229,221,.75)}
#pfAlertNote:empty{display:none}
</style>`);
function mount(){
  const share=$('omShare');if(share&&!$('omAlert'))share.insertAdjacentHTML('afterend','<div id="omAlert" hidden><p>Get a ping when it\'s your turn?</p><button id="omAlertGo">Turn on</button><button id="omAlertNo">Not now</button></div>');
  const dev=$('pfDev');if(dev&&!$('pfAlert'))dev.insertAdjacentHTML('afterend','<div class="pfAlert"><span>Turn alerts</span><button class="ghost" id="pfAlert" hidden>Turn on</button></div><p id="pfAlertNote"></p>');
  if($('omAlertGo')&&!$('omAlertGo').onclick){
    $('omAlertGo').onclick=async()=>{$('omAlertGo').disabled=true;const s=await turnOn();$('omAlertGo').disabled=false;
      try{localStorage.setItem(ASKED,'1')}catch(e){}$('omAlert').hidden=true;
      OnlineUI.toast(s==='on'?"Alerts on. We'll ping you when it's your turn.":s==='blocked'?'Alerts are blocked in your settings.':'Alerts are off.')};
    $('omAlertNo').onclick=()=>{try{localStorage.setItem(ASKED,'1')}catch(e){}$('omAlert').hidden=true};
  }
  if($('pfAlert')&&!$('pfAlert').onclick)$('pfAlert').onclick=async()=>{const b=$('pfAlert');b.disabled=true;
    const s=b.dataset.on==='1'?await turnOff():await turnOn();b.disabled=false;paint(s)};
}
const NOTE={install:'On iPhone, add the game to your Home Screen (Share, then Add to Home Screen) and open it from there to get turn alerts.',
  blocked:'Alerts are blocked for this site. Turn them on in your phone\'s settings.',unsupported:'This browser can\'t show alerts.'};
function paint(s){
  const b=$('pfAlert');if(!b)return;
  b.hidden=!(s==='on'||s==='off');b.dataset.on=s==='on'?'1':'0';b.textContent=s==='on'?'Turn off':'Turn on';
  $('pfAlertNote').textContent=NOTE[s]||'';
  b.closest('.pfAlert').hidden=s==='unavailable';
}
async function offer(){
  mount();let asked=false;try{asked=localStorage.getItem(ASKED)==='1'}catch(e){}
  if(asked)return;
  const card=document.querySelector('#onMatch.on #omT'),title=card&&card.textContent;
  const s=await state();
  const still=document.querySelector('#onMatch.on #omT');   // the player may have moved on while we checked
  if(s==='off'&&$('omAlert')&&still&&still.textContent===title)$('omAlert').hidden=false;
}
async function refreshProfile(){mount();const s=await state();if(s==='on')resync();paint(s)}
window.Alerts={state,turnOn,turnOff,offer,refreshProfile};
})();
