/* Head 2 Head: talks to the game server. Never throws; a failed call comes back as {ok:false}. */
(function(){
const KEY='solShootKey';
let memKey=null;
const getKey=()=>{try{return localStorage.getItem(KEY)||memKey}catch(e){return memKey}};
const setKey=k=>{memKey=k;try{if(k)localStorage.setItem(KEY,k);else localStorage.removeItem(KEY)}catch(e){}};

async function api(method,path,body){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),8000);
  try{
    const h={'content-type':'application/json'},k=getKey();if(k)h['x-player-key']=k;
    const r=await fetch(path,{method,headers:h,body:body?JSON.stringify(body):undefined,signal:ctl.signal,cache:'no-store'});
    let b={};try{b=await r.json()}catch(e){}
    return{ok:r.ok,status:r.status,body:b||{}};
  }catch(e){return{ok:false,status:0,body:{error:'offline'}}}
  finally{clearTimeout(timer)}
}
const down=r=>r.status===0||r.status>=500;

async function createPlayer(adj,noun,num){const r=await api('POST','/api/player',{adj,noun,num});if(r.ok)setKey(r.body.key);return r}
async function recover(code){
  const old=getKey(),r=await api('POST','/api/recover',{code});
  if(r.ok){setKey(r.body.key);
    // switching players on this device: sign the old one out here so its key doesn't linger
    if(old&&old!==r.body.key)fetch('/api/player',{method:'POST',headers:{'content-type':'application/json','x-player-key':old},body:JSON.stringify({action:'signout'})}).catch(()=>{});}
  return r}

async function share(url,text){
  try{if(navigator.share){await navigator.share({text,url});return'shared'}}catch(e){if(e&&e.name==='AbortError')return'cancelled'}
  try{await navigator.clipboard.writeText(`${text} ${url}`);return'copied'}catch(e){return'failed'}
}

window.Online={api,down,hasPlayer:()=>!!getKey(),key:getKey,forget:()=>setKey(null),
  me:()=>api('GET','/api/player'),createPlayer,recover,
  createMatch:(mode,coach,to)=>api('POST','/api/match',to?{mode,coach,to}:{mode,coach}),
  getMatch:id=>api('GET','/api/match?id='+encodeURIComponent(id)),
  act:(id,body)=>api('POST','/api/match?id='+encodeURIComponent(id),body),
  list:()=>api('GET','/api/matches'),share,
  round:(mode,coach)=>api('POST','/api/round',{mode,coach}),
  roundResult:(id,result)=>api('POST','/api/round?id='+encodeURIComponent(id),{result}),
  board:(b,p,v)=>api('GET',`/api/board?b=${b}&p=${p}&v=${v}`),
  friends:()=>api('GET','/api/friends'),
  friendAct:body=>api('POST','/api/friends',body)};
})();
