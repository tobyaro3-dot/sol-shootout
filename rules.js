/* Sol SC Shootout: rules shared by the game (window.SolRules) and the server (module.exports).
   The server decides every online result with this same code, so phone and server always agree. */
(function(root){
const GW=3.66,GH=2.44,PR=0.06,XMAX=4.6;
const tyOf=p=>0.2+p*2.75;
const num=v=>typeof v==='number'&&isFinite(v)?v:0;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

/* ---------- shot model ---------- */
function makeShot(x,p){
  const ty=tyOf(p),ax=Math.abs(x),s=Math.sign(x)||1,d=ax<0.9?'M':(s>0?'R':'L');
  const band=ty<0.9?'low':ty<1.7?'mid':'high';
  if(ax>3.85)return{d,q:'miss',band,T:{x,y:Math.min(ty,2.2)}};
  if(ax>3.6)return{d,q:'post',band,T:{x:s*(GW+PR),y:Math.min(ty,2.3)}};
  if(ty>2.4)return{d,q:'over',band:'high',T:{x,y:3.05}};
  if(d==='M'&&ty<1.1)return{d,q:'panenka',band,T:{x,y:1.3}};
  if(ax>2.9&&ty>1.85)return{d,q:'bins',band,T:{x:s*Math.min(ax,3.35),y:Math.min(ty,2.2)}};
  return{d,q:'normal',band,T:{x,y:ty}};
}
const isCentral=k=>Math.abs(k.x)<0.7;
/* the diving body runs from the keeper's launch point to his hands, so a low shot it flies across is blocked
   (top corners still need the hands) */
function bodyBlocks(sh,k){
  const T=sh.T;if(sh.q==='bins'||T.y>1.3||Math.abs(T.x)>Math.abs(k.x))return false;
  const s=Math.sign(k.x),ax=s*0.6,ay=0.5,bx=k.x,by=Math.min(k.y,1.2),dx=bx-ax,dy=by-ay;
  const t=Math.max(0,Math.min(1,((T.x-ax)*dx+(T.y-ay)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(T.x-(ax+t*dx),T.y-(ay+t*dy))<0.55;
}
/* where the keeper's hands go on a near miss: leaning toward the ball, but never closer than 0.9 m, so it looks like a miss */
function nearMissTarget(k,T){const dx=k.x-T.x,dy=k.y-T.y,d=Math.hypot(dx,dy)||1,f=Math.min(1,Math.max(0.4,0.9/d));return{x:T.x+dx*f,y:T.y+dy*f}}
/* on a goal where the keeper guessed the right side, where his hands go so the ball never looks like it went through him.
   His body runs from the hands back toward the middle (about 1.8 m); the ball must stay 0.85 m clear of all of it.
   Tries, in order: his own dive, the near-miss dive, falling short of the ball, then going over or under it. */
function keeperGap(h,T){const s=Math.sign(h.x)||1,ax=h.x-s*1.8,ay=Math.max(0.3,h.y-0.5),dx=h.x-ax,dy=h.y-ay;
  const t=Math.max(0,Math.min(1,((T.x-ax)*dx+(T.y-ay)*dy)/(dx*dx+dy*dy)));return Math.hypot(T.x-(ax+t*dx),T.y-(ay+t*dy))}
function goalDiveTarget(k,T){
  const s=Math.sign(k.x)||1,ok=h=>Math.sign(h.x)===s&&Math.abs(h.x)<=3.6&&h.y>=0.1&&h.y<=2.4&&keeperGap(h,T)>=0.85;
  const nm=nearMissTarget(k,T),c=[k,nm,{x:T.x-s*1.0,y:T.y}];
  if(T.y<=1.05)c.push({x:k.x,y:T.y+1.35},{x:T.x,y:T.y+1.35});
  if(T.y>=0.9)c.push({x:k.x,y:Math.max(0.1,T.y-0.85)},{x:T.x,y:Math.max(0.1,T.y-0.85)});
  for(const h of c)if(ok(h))return h;
  let best=k,g=-1;for(const h of c){const q={x:Math.sign(h.x)===s?Math.max(-3.6,Math.min(3.6,h.x)):s*0.8,y:Math.max(0.1,Math.min(2.4,h.y))},v=keeperGap(q,T);if(v>g){g=v;best=q}}
  return best;
}
function outcome(sh,k){
  const kn='The keeper';
  if(sh.q==='miss')return{goal:false,t:'Wide!',s:'Pulled it past the post.'};
  if(sh.q==='post')return{goal:false,t:'Off the post!',s:'So close. Clanged it.'};
  if(sh.q==='over')return{goal:false,t:'Over the bar!',s:'Too much power.'};
  if(sh.q==='panenka')return isCentral(k)?{goal:false,save:'stand',t:'Caught it.',s:'A Panenka only works if the keeper dives.'}:{goal:true,t:'Panenka!',s:'Ice cold. Chipped it down the middle.'};
  const T=sh.T;
  if(isCentral(k)){
    if(Math.abs(T.x)<1.05)return T.y>1.7?{goal:false,save:'tipM',t:'Saved!',s:`${kn} stays big and tips it over.`}:{goal:false,save:'stand',t:'Saved!',s:`${kn} stood tall.`};
    return{goal:true,t:'Goal!',s:'The keeper stood still.'};
  }
  const d=Math.hypot(T.x-k.x,T.y-k.y),same=Math.sign(T.x)===Math.sign(k.x);
  const reach=sh.q==='bins'?0.35:1.0;
  if(same&&d<reach)return T.y<0.45?{goal:false,save:'smother',t:'Saved!',s:`${kn} gets down and smothers it.`}:T.y<0.8?{goal:false,save:'parry',t:'Saved!',s:`${kn} pushes it wide.`}:T.y<1.6?{goal:false,save:'catch',t:'Saved!',s:`${kn} holds on to it.`}:{goal:false,save:'tip',t:'Saved!',s:`${kn} tips it over the bar.`};
  if(same&&bodyBlocks(sh,k))return T.y<0.45?{goal:false,save:'smother',t:'Saved!',s:`${kn} throws his body in the way.`}:{goal:false,save:'parry',t:'Saved!',s:`${kn} blocks it with his body.`};
  if(same&&d<1.5)return{goal:true,finger:true,t:sh.q==='bins'?'Top bins!':'Goal!',s:'Fingertips, but not enough.'};
  if(same)return{goal:true,t:'Goal!',s:'Right side, wrong spot.'};
  return{goal:true,t:sh.q==='bins'?'Top bins!':'Goal!',s:'Sent the keeper the wrong way.'};
}
/* 0 or 1 once the shootout is decided, -1 while it is still open */
function penWinner(k0,k1){
  const a=k0.filter(Boolean).length,b=k1.filter(Boolean).length,ta=k0.length,tb=k1.length;
  if(ta<=5&&tb<=5){if(a>b+(5-tb))return 0;if(b>a+(5-ta))return 1}
  if(ta===tb&&ta>=5&&a!==b)return a>b?0:1;return -1;
}
const clampShot=s=>({x:clamp(num(s&&s.x),-XMAX,XMAX),p:clamp(num(s&&s.p),0,1)});
const clampKeep=k=>({x:clamp(num(k&&k.x),-3.5,3.5),y:clamp(num(k&&k.y),0.25,2.4)});

/* ---------- seeded random (mulberry32) ---------- */
function rng(seed){let a=seed>>>0;return function(){a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}

/* ---------- challenge results: 1 = a wins, -1 = b wins, 0 = draw ---------- */
const sgn=v=>v>0?1:v<0?-1:0;
const cmpTarget=(a,b)=>sgn(a.hits-b.hits);
function cmpWood(a,b){
  if(a.finished!==b.finished)return a.finished?1:-1;
  if(a.finished)return sgn(b.shots-a.shots);
  if(a.prog!==b.prog)return sgn(a.prog-b.prog);
  return sgn(b.shots-a.shots);
}
const int=v=>Number.isInteger(v);
function validTarget(r){
  if(!r||!int(r.hits)||!int(r.shots)||!int(r.score))return false;
  return r.hits>=0&&r.hits<=r.shots&&r.shots<=26&&r.score>=0&&r.score<=3*r.hits;
}
function validWood(r){
  if(!r||typeof r.finished!=='boolean'||!int(r.prog)||!int(r.shots))return false;
  if(r.prog<0||r.prog>3||r.shots>80||r.shots<r.prog)return false;
  if(r.finished!==(r.prog===3))return false;
  if(!r.finished&&r.shots<r.prog+3)return false;
  return true;
}

/* ---------- nickname words (approved 2026-12-08) ---------- */
const ADJ=['Swift','Rapid','Turbo','Lightning','Flash','Rocket','Clever','Silky','Tricky','Slick','Smooth','Magic','Mighty','Fearless','Bold','Iron','Thunder','Titan','Golden','Cosmic','Electric','Neon','Royal','Shadow','Solar','Sunny','Blazing','Radiant','Stellar','Supreme'];
const NOUN=['Striker','Keeper','Winger','Captain','Playmaker','Defender','Sweeper','Finisher','Panenka','Nutmeg','Rabona','Volley','Header','Chip','Dribbler','Bicycle','Hat Trick','Golazo','Top Bins','Screamer','Banger','Brace','Cleats','Crossbar','Corner','Net Buster','Boot','Free Kick'];
const nickname=(adj,noun,n)=>`${adj} ${noun} ${n}`;

/* the least time a real round can take: Target runs 30 s; each Woodwork shot takes over a second */
const minRoundMs=(mode,r)=>mode==='target'?25000:mode==='wood'&&r&&Number.isInteger(r.shots)?r.shots*1000:0;
const R={minRoundMs,GW,GH,PR,XMAX,tyOf,makeShot,outcome,isCentral,bodyBlocks,nearMissTarget,goalDiveTarget,penWinner,clampShot,clampKeep,rng,cmpTarget,cmpWood,validTarget,validWood,ADJ,NOUN,nickname};
if(typeof module!=='undefined'&&module.exports)module.exports=R;else root.SolRules=R;
})(typeof window!=='undefined'?window:this);
