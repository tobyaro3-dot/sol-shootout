/* Ball Locker: the balls, how each one unlocks, and the pictures wrapped around them.
   The rules part (unlocks, progress, cleaning a ball choice) is plain JS, shared with the server and tests.
   The picture part runs only in the browser: each ball is painted pixel by pixel on the sphere (so nothing stretches),
   with the real Sol SC crest and sun laid on top. The ball's size and physics never change, only its picture. */
(function(root){
const IDS=['classic','sun','club','retro','custom','coach'];
const INFO={
  classic:{name:'Classic',tag:'The ball every player starts with.',req:'Starter ball'},
  sun:{name:'Sol Sun',tag:'Navy blades and the Sol sun on every side.',req:'Score 10 goals'},
  club:{name:'Sol SC',tag:'The club crest, blue swirls and a gold streak.',req:'Score 5 in a row'},
  retro:{name:'Retro',tag:'Old-school panels in navy and gold.',req:'Play 3 different modes'},
  custom:{name:'Custom',tag:'Your colors, your pattern.',req:'Score 50 goals'},
  coach:{name:'Coach Giancarlo',tag:"Coach Giancarlo's face, only for the best on the board.",req:'Top 3 on a weekly board'}};
const MODES=['cpu','pvp','online','target','wood'];
const PATS=['Swirl','Stripes','Panels'];
const PAL={main:['#2f7bff','#0f2a4a','#e0115f','#1aa260','#7a3cff','#111111'],accent:['#E5DA1A','#ffffff','#ff7a1a','#6ec6ff','#e0115f','#111111'],trim:['#ffffff','#f0e8d4','#0f2a4a','#E5DA1A','#cfd6de','#111111']};

const blank=()=>({goals:0,cur:0,best:0,modes:[],coach:false});
const n=v=>Number.isFinite(+v)&&+v>0?Math.min(1e6,Math.floor(+v)):0;
function cleanProg(p){p=p&&typeof p==='object'?p:{};return{goals:n(p.goals),cur:n(p.cur),best:Math.max(n(p.best),n(p.cur)),modes:[...new Set((Array.isArray(p.modes)?p.modes:[]).filter(m=>MODES.includes(m)))],coach:p.coach===true}}
/* two copies of the same player's progress (this phone and the server): keep the most of each */
function merge(a,b){a=cleanProg(a);b=cleanProg(b);return{goals:Math.max(a.goals,b.goals),cur:a.cur,best:Math.max(a.best,b.best),modes:[...new Set([...a.modes,...b.modes])],coach:a.coach||b.coach}}
/* one of your own penalty kicks: a goal adds to the count and the run, a miss ends the run */
function kick(p,goal){p=cleanProg(p);if(goal){p.goals++;p.cur++;p.best=Math.max(p.best,p.cur)}else p.cur=0;return p}
function played(p,mode){p=cleanProg(p);if(MODES.includes(mode)&&!p.modes.includes(mode))p.modes.push(mode);return p}
function need(id){return{classic:[0,0],sun:['goals',10],club:['best',5],retro:['modes',3],custom:['goals',50],coach:['coach',1]}[id]}
function have(id,p){p=cleanProg(p);const[k]=need(id);return k===0?0:k==='modes'?p.modes.length:k==='coach'?(p.coach?1:0):p[k]}
const unlocked=(id,p)=>IDS.includes(id)&&have(id,p)>=need(id)[1];
/* a ball choice from anywhere (this phone, the server, another player): only known balls and palette colours */
function cleanBall(b){b=b&&typeof b==='object'?b:{};const id=IDS.includes(b.id)?b.id:'classic';if(id!=='custom')return{id};
  const pick=(k,v)=>PAL[k].includes(v)?v:PAL[k][0];return{id,pat:PATS.includes(b.pat)?b.pat:'Swirl',main:pick('main',b.main),accent:pick('accent',b.accent),trim:pick('trim',b.trim)}}

const Balls={IDS,INFO,MODES,PATS,PAL,blank,cleanProg,merge,kick,played,need,have,unlocked,cleanBall};
if(typeof module!=='undefined'&&module.exports){module.exports=Balls;return}

/* ---------------- pictures (browser only) ---------------- */
const NAVY=[15,42,74],DEEP=[8,22,40],BLUE=[47,123,255],SKY=[110,190,255],YEL=[229,218,26],WHITE=[246,243,236],BLACK=[22,22,24],GREY=[150,158,168],CREAM=[240,232,212];
const PHI=(1+Math.sqrt(5))/2;
const norm=v=>{const l=Math.hypot(v[0],v[1],v[2]);return[v[0]/l,v[1]/l,v[2]/l]},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const sm=(e0,e1,x)=>{const t=Math.max(0,Math.min(1,(x-e0)/(e1-e0)));return t*t*(3-2*t)};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
/* a real football: 12 pentagons (icosahedron corners) and 20 hexagons (dodecahedron corners) */
const PENT=[],HEX=[];
for(const a of[-1,1])for(const b of[-1,1]){PENT.push(norm([0,a,b*PHI]),norm([a,b*PHI,0]),norm([b*PHI,0,a]))}
for(const a of[-1,1])for(const b of[-1,1])for(const c of[-1,1])HEX.push(norm([a,b,c]));
for(const a of[-1,1])for(const b of[-1,1]){HEX.push(norm([0,a*PHI,b/PHI]),norm([a*PHI,b/PHI,0]),norm([b/PHI,0,a*PHI]))}
function panels(d){let b1=-2,b2=-2,pent=false;
  for(const p of PENT){const v=dot(d,p);if(v>b1){b2=b1;b1=v;pent=true}else if(v>b2)b2=v}
  for(const p of HEX){const v=dot(d,p)*1.0265;if(v>b1){b2=b1;b1=v;pent=false}else if(v>b2)b2=v}   // hexagon faces sit closer to the centre
  return{pent,seam:b1-b2}}

/* decals: a square picture laid on the ball around one direction, seen straight on (no stretching) */
function decal(axis,up,ang,img){axis=norm(axis);const r=norm([up[1]*axis[2]-up[2]*axis[1],up[2]*axis[0]-up[0]*axis[2],up[0]*axis[1]-up[1]*axis[0]]);
  const u=[axis[1]*r[2]-axis[2]*r[1],axis[2]*r[0]-axis[0]*r[2],axis[0]*r[1]-axis[1]*r[0]];return{axis,r,u,t:Math.tan(ang),c:Math.cos(ang*1.5),img}}
function stamp(d,col,ds){for(const k of ds){if(!k.img)continue;const z=dot(d,k.axis);if(z<k.c)continue;const x=dot(d,k.r)/z/k.t,y=dot(d,k.u)/z/k.t;if(x<-1||x>1||y<-1||y>1)continue;
  const S=k.img.width,px=Math.min(S-1,((x*.5+.5)*S)|0),py=Math.min(S-1,((-y*.5+.5)*S)|0),i=(py*S+px)*4,a=k.img.data[i+3]/255;if(a>0)col=mix(col,[k.img.data[i],k.img.data[i+1],k.img.data[i+2]],a)}return col}

const ART={};
function square(S,draw){const c=document.createElement('canvas');c.width=c.height=S;draw(c.getContext('2d'),S);return c.getContext('2d').getImageData(0,0,S,S)}
function fit(img,S,scale=1){return square(S,(g)=>{const k=Math.min(S/img.width,S/img.height)*scale,w=img.width*k,h=img.height*k;g.drawImage(img,(S-w)/2,(S-h)/2,w,h)})}
const loadImg=src=>new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=src});
/* the real Sol SC artwork: the crest and the sun cut from it */
const ready=Promise.all([loadImg('crest.png'),loadImg('sol-sun.png'),loadImg('target-face.png')]).then(([crest,sun,face])=>{
  Balls.ok=true;
  if(sun)ART.sun=fit(sun,512);
  if(crest)ART.crest=fit(crest,512,0.96);
  ART.word=square(512,(g,S)=>{g.translate(S/2,S/2);g.font=`italic 800 ${S*0.34}px "Barlow Condensed",Impact,sans-serif`;g.textAlign='center';g.textBaseline='middle';
    g.lineJoin='round';g.lineWidth=S*0.05;g.strokeStyle='#0f2a4a';g.strokeText('SOL SC',0,S*0.02);g.fillStyle='#ffffff';g.fillText('SOL SC',0,S*0.02)});
  /* Coach Giancarlo's face (the Target mode photo, with his OK) as a round sticker in a gold ring */
  if(face)ART.face=square(512,(g,S)=>{const c=S/2,r=S*0.48;g.fillStyle='#E5DA1A';g.beginPath();g.arc(c,c,r,0,7);g.fill();g.fillStyle='#0f2a4a';g.beginPath();g.arc(c,c,r*0.9,0,7);g.fill();
    g.save();g.beginPath();g.arc(c,c,r*0.86,0,7);g.clip();const k=Math.max(r*1.72/face.width,r*1.72/face.height)*1.04;g.drawImage(face,c-face.width*k/2,c-face.height*k/2,face.width*k,face.height*k);g.restore()});
});

function football(fillP,fillH,seamC,ring,extra){return d=>{const p=panels(d);let col=p.pent?fillP:fillH;
  if(ring&&p.pent)col=mix(col,ring,sm(0.016,0.022,p.seam)*sm(0.045,0.038,p.seam));   // a thin ring inside each pentagon
  col=mix(col,seamC,sm(0.022,0.006,p.seam));return extra?stamp(d,col,extra):col}}
const azim=d=>Math.atan2(d[2],-d[0]);
function painter(b){
  const SUN=ART.sun,CREST=ART.crest,X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  switch(b.id){
    case 'sun':return d=>{const v=Math.sin(3*(azim(d)+1.1*d[1]));let col=WHITE;const k=sm(0.36,0.40,v);   // three twisted navy blades edged in gold
      col=mix(col,NAVY,k);col=mix(col,YEL,sm(0.29,0.33,v)*(1-k));
      return stamp(d,col,[decal(X,Y,0.5,SUN),decal([-1,0,0],Y,0.5,SUN),decal(Y,Z,0.24,SUN),decal([0,-1,0],Z,0.24,SUN)])};
    case 'club':return d=>{const ph=azim(d);let col=mix(DEEP,NAVY,1-Math.abs(d[1]));
      for(const c of[-0.42,0.42]){const w=0.15,s=d[1]-c-0.18*Math.sin(2*ph+d[1]*3);col=mix(col,mix(BLUE,SKY,sm(-w,w,s)),sm(w,w-0.02,Math.abs(s)));col=mix(col,YEL,sm(0.012,0.004,Math.abs(Math.abs(s)-w-0.035)))}
      col=mix(col,YEL,sm(0.02,0.006,Math.abs(d[1]-0.16*Math.sin(2*ph+1))));
      return stamp(d,col,[decal(X,Y,0.5,CREST),decal([-1,0,0],Y,0.5,CREST),decal(Z,Y,0.55,ART.word),decal([0,0,-1],Y,0.55,ART.word)])};
    case 'retro':return football(NAVY,CREAM,[120,110,95],YEL,[decal(PENT[0],Y,0.17,SUN),decal(PENT[11],Y,0.17,SUN)]);
    case 'coach':return football(NAVY,[20,48,78],YEL,null,[decal(X,Y,0.6,ART.face),decal([-1,0,0],Y,0.6,ART.face),decal(Z,Y,0.2,SUN),decal([0,0,-1],Y,0.2,SUN)]);
    case 'custom':{const m=hex(b.main),a=hex(b.accent),t=hex(b.trim);
      if(b.pat==='Panels')return football(m,t,a,a,[decal(PENT[0],Y,0.17,SUN)]);
      if(b.pat==='Stripes')return d=>{const v=Math.sin(azim(d)*5);let col=mix(t,m,sm(0.15,0.2,v));col=mix(col,a,sm(0.06,0.02,Math.abs(v)));return stamp(d,col,[decal(Y,Z,0.25,SUN),decal([0,-1,0],Z,0.25,SUN)])};
      return d=>{const s=Math.sin(2*azim(d)+d[1]*4);let col=mix(t,m,sm(-0.1,0.1,s));col=mix(col,a,sm(0.09,0.02,Math.abs(s-0.55)));return stamp(d,col,[decal(X,Y,0.38,SUN),decal([-1,0,0],Y,0.38,SUN)])}}
    default:return football(BLACK,WHITE,GREY,null,null);
  }
}
/* the ball's picture at a given width (height is half): cached, since painting takes a moment */
const cache=new Map();
function texture(b,W=512){b=cleanBall(b);const key=JSON.stringify(b)+W;if(cache.has(key))return cache.get(key);
  const H=W/2,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),im=g.createImageData(W,H),D=im.data,f=painter(b);
  for(let y=0;y<H;y++){const th=(y+.5)/H*Math.PI,st=Math.sin(th),ct=Math.cos(th);
    for(let x=0;x<W;x++){const ph=(x+.5)/W*Math.PI*2,col=f([-Math.cos(ph)*st,ct,Math.sin(ph)*st]),i=(y*W+x)*4;D[i]=col[0];D[i+1]=col[1];D[i+2]=col[2];D[i+3]=255}}
  g.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=4;
  if(cache.size>24){const k=cache.keys().next().value;cache.get(k).dispose();cache.delete(k)}
  cache.set(key,t);return t}

/* this phone's locker: progress and the equipped ball, kept in localStorage */
const LS='solBallLocker';
function load(){try{const v=JSON.parse(localStorage.getItem(LS))||{};return{p:cleanProg(v.p),eq:cleanBall(v.eq),custom:cleanBall({...v.custom,id:'custom'})}}catch(e){return{p:blank(),eq:{id:'classic'},custom:cleanBall({id:'custom'})}}}
function save(s){try{localStorage.setItem(LS,JSON.stringify(s))}catch(e){}}
Object.assign(Balls,{ready,texture,load,save});
root.Balls=Balls;
})(typeof window!=='undefined'?window:this);
