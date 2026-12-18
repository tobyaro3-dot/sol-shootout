{
const $=id=>document.getElementById(id);
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const easeOut=t=>1-Math.pow(1-t,3);
const easeIO=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const rad=d=>d*Math.PI/180;
const HEX={navy:0x09202D,sea:0x7ECAC9,sol:0xE5DA1A,sand:0xECE5DD};
const SPOT=V3(0,0.11,11), S0=V3(-0.8,0,12.35), S1=V3(-0.4,0,11.3);
const KEEP_Z=0.25;

/* ---------- renderer, scene, camera ---------- */
const stage=$('stage'), arrowC=$('arrow'), actx=arrowC.getContext('2d');
const R=new THREE.WebGLRenderer({antialias:true});
R.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
stage.insertBefore(R.domElement,arrowC);
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(40,1,0.1,400);
const camBase={pos:V3(0,2.4,20),look:V3(0,0.9,0)}, camPush={v:0,t:0};
const HERO={k:1,t:0,off:V3(0.9,2.6,-2.4),look:V3(0,-0.2,0.6),drift:0.28};let heroOn=()=>['menu','penSel','tpSel','woodSel','how'].some(id=>{const e=document.getElementById(id);return e&&e.classList.contains('on')});

function canvasTex(w,h,draw,rep){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}t.anisotropy=4;return t}

scene.background=canvasTex(4,256,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#01060a');gr.addColorStop(.6,'#051521');gr.addColorStop(1,'#0b2636');g.fillStyle=gr;g.fillRect(0,0,w,h)});
scene.fog=new THREE.Fog(0x061722,40,130);

scene.add(new THREE.HemisphereLight(0x9fc8e0,0x0f2a18,0.28));
const sun=new THREE.DirectionalLight(0xffffff,0.55);sun.position.set(7,16,14);sun.target.position.set(0,0,5);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-9,right:9,top:12,bottom:-6,near:1,far:50});sun.shadow.bias=-0.0006;
scene.add(sun,sun.target);
const rim=new THREE.DirectionalLight(0xdff8f6,1.3);rim.position.set(-8,9,-12);scene.add(rim);

/* pitch */
const grass=canvasTex(256,512,(g,w,h)=>{for(let i=0;i<8;i++){g.fillStyle=i%2?'#14482a':'#185231';g.fillRect(0,i*h/8,w,h/8)}for(let i=0;i<5000;i++){g.fillStyle=`rgba(${Math.random()<.5?'0,0,0':'255,255,255'},${Math.random()*.06})`;g.fillRect(Math.random()*w,Math.random()*h,2,2)}},[6,3]);
const pitch=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.MeshLambertMaterial({map:grass}));
pitch.rotation.x=-Math.PI/2;pitch.position.z=10;pitch.receiveShadow=true;scene.add(pitch);
const lineMat=new THREE.MeshBasicMaterial({color:0xf1f4ef,transparent:true,opacity:.85});
function line(x,z,w,d){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),lineMat);m.rotation.x=-Math.PI/2;m.position.set(x,0.006,z);scene.add(m)}
line(0,0,70,0.12);line(0,5.5,18.32,0.12);line(-9.16,2.75,0.12,5.5);line(9.16,2.75,0.12,5.5);
line(0,16.5,40.32,0.12);line(-20.16,8.25,0.12,16.5);line(20.16,8.25,0.12,16.5);
{const s=new THREE.Mesh(new THREE.CircleGeometry(0.12,20),lineMat);s.rotation.x=-Math.PI/2;s.position.set(0,0.007,11);scene.add(s)}

/* goal */
const white=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.35});
const grey=new THREE.MeshStandardMaterial({color:0x9aa3a8,roughness:.6});
function bar(a,b,r,mat){const d=b.clone().sub(a),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),14),mat);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V3(0,1,0),d.normalize());m.castShadow=true;scene.add(m);return m}
const GW=3.66,GH=2.44,GD=2.0,BH=1.55,PR=0.06;
const FRAME={L:bar(V3(-GW-PR,0,0),V3(-GW-PR,GH+PR*2,0),PR,white.clone()),R:bar(V3(GW+PR,0,0),V3(GW+PR,GH+PR*2,0),PR,white.clone()),B:bar(V3(-GW-PR*2,GH+PR,0),V3(GW+PR*2,GH+PR,0),PR,white.clone())};
for(const k in FRAME)FRAME[k].userData.p0=FRAME[k].position.clone();
for(const s of [-1,1]){bar(V3(s*GW,0,-GD),V3(s*GW,BH,-GD),0.025,grey);bar(V3(s*(GW+PR),GH,0),V3(s*GW,BH,-GD),0.025,grey);bar(V3(s*GW,0,0),V3(s*GW,0,-GD),0.02,grey)}
bar(V3(-GW,BH,-GD),V3(GW,BH,-GD),0.025,grey);
const netTex=canvasTex(64,64,(g,w,h)=>{g.strokeStyle='rgba(255,255,255,1)';g.lineWidth=9;g.beginPath();g.moveTo(0,0);g.lineTo(w,h);g.moveTo(w,0);g.lineTo(0,h);g.stroke()});
netTex.wrapS=netTex.wrapT=THREE.RepeatWrapping;netTex.generateMipmaps=false;netTex.minFilter=THREE.LinearFilter;netTex.anisotropy=1;
const netMat=new THREE.MeshBasicMaterial({map:netTex,color:0xd3e2e6,transparent:true,opacity:.85,alphaTest:.12,side:THREE.DoubleSide,depthWrite:false});
const CELL=0.12,nets=[],bulges=[];
/* a net panel built straight in world space so it can be pushed out along its normal */
function netPanel(A,Bp,C,D,nu,nv,n){
  const pos=[],uv=[],idx=[],wt=[],lu=A.distanceTo(Bp),lv=A.distanceTo(D),sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;
    const p=A.clone().multiplyScalar((1-u)*(1-v)).add(Bp.clone().multiplyScalar(u*(1-v))).add(C.clone().multiplyScalar(u*v)).add(D.clone().multiplyScalar((1-u)*v));
    pos.push(p.x,p.y,p.z);uv.push(u*lu/CELL,v*lv/CELL);wt.push(sm(Math.min(u,1-u)*lu/0.45)*sm(Math.min(v,1-v)*lv/0.45))}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+2,d=a+nu+1;idx.push(a,b,c,a,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
  scene.add(new THREE.Mesh(g,netMat));nets.push({g,base:Float32Array.from(pos),w:Float32Array.from(wt),n:n.clone().normalize()});
}
netPanel(V3(-GW,0,-GD),V3(GW,0,-GD),V3(GW,BH,-GD),V3(-GW,BH,-GD),48,12,V3(0,0,-1));
netPanel(V3(-GW,GH,0),V3(GW,GH,0),V3(GW,BH,-GD),V3(-GW,BH,-GD),48,12,V3(0,GD,BH-GH));
netPanel(V3(-GW,0,0),V3(-GW,0,-GD),V3(-GW,BH,-GD),V3(-GW,GH,0),12,14,V3(-1,0,0));
netPanel(V3(GW,0,0),V3(GW,0,-GD),V3(GW,BH,-GD),V3(GW,GH,0),12,14,V3(1,0,0));
const netAmp=b=>{const t=b.t;return t<0.14?b.a*Math.sin(t/0.14*Math.PI/2):b.a*Math.exp(-(t-0.14)*4)*Math.cos((t-0.14)*13)};
const roofY=z=>GH+(BH-GH)*clamp(-z/GD,0,1);
const ROOFN=V3(0,GD,BH-GH).normalize();
const inGoalBox=q=>q.z<0&&q.z>-GD&&Math.abs(q.x)<GW&&q.y<roofY(q.z);
const prevP=new THREE.Vector3();
function netW(P,n){let best=null,bd=-2;for(const N of nets){const d=Math.abs(N.n.dot(n));if(d>bd){bd=d;best=N}}
  let w=1,m=1e9;const b=best.base;for(let i=0;i<best.w.length;i++){const q=(b[i*3]-P.x)**2+(b[i*3+1]-P.y)**2+(b[i*3+2]-P.z)**2;if(q<m){m=q;w=best.w[i]}}return w}
function hitNet(P,n,sp,inward){if(inward)SFX.thud(.3);else SFX.net();const bb={P:P.clone(),n:inward?n.clone().negate():n.clone(),a:clamp(sp*(inward?0.02:0.05),inward?0.08:0.25,inward?0.2:0.6),t:0,w:netW(P,n)};bulges.push(bb);nets.dirty=true;return bb}
function physStep(h){
  const v=B.vel,p=ball.position;prevP.copy(p);v.y-=9.8*h;p.addScaledVector(v,h);
  if(p.y<0.11){if(v.y<-1.2)SFX.bounce(-v.y*0.06);p.y=0.11;v.y=Math.abs(v.y)*.45;if(v.y<0.35)v.y=0;v.x*=.85;v.z*=.85}
  if(p.y<=0.111&&v.y===0){const f=Math.max(0,1-1.6*h);v.x*=f;v.z*=f}
  if(B.inGoal&&p.z<0){
    let n=null;const P=p.clone();
    if(p.z<-GD+0.11){n=V3(0,0,-1);P.z=-GD}else if(Math.abs(p.x)>GW-0.11){n=V3(Math.sign(p.x),0,0);P.x=Math.sign(p.x)*GW}else if(p.y>roofY(p.z)-0.11){n=ROOFN.clone();P.y=roofY(P.z)}
    if(n){P.addScaledVector(n,-0.11);const bb=hitNet(P,n,v.length(),false);B.mode='net';B.net={P,n,t:0,b:bb};B.inGoal=false;p.copy(P);return}
  }
  if(B.contain){if(p.z<-GD+0.11){p.z=-GD+0.11;v.z=Math.abs(v.z)*.2}if(Math.abs(p.x)>GW-0.11){p.x=Math.sign(p.x)*(GW-0.11);v.x=-v.x*.2}if(p.z>-0.05&&p.z<0.3){p.z=-0.05;v.z=-Math.abs(v.z)*.2}if(p.y>roofY(p.z)-0.11){p.y=roofY(p.z)-0.11;v.y=-Math.abs(v.y)*.2}}
  else if(!B.inGoal&&!inGoalBox(prevP)&&prevP.z<0.05){
    /* coming at the net from outside: bounce off instead of passing through */
    const pad=V3(0,0,0);
    const near=q=>q.z<0.11&&q.z>-GD-0.11&&Math.abs(q.x)<GW+0.11&&q.y<roofY(clamp(q.z,-GD,0))+0.11;
    if(near(p)&&!(prevP.z>=0&&p.z>=-0.11&&Math.abs(p.x)<GW&&p.y<GH)){
      const sp=v.length();
      if(prevP.y>=roofY(clamp(prevP.z,-GD,0))+0.05){p.y=roofY(clamp(p.z,-GD,0))+0.11;const vn=v.dot(ROOFN);if(vn<0)v.addScaledVector(ROOFN,-vn*1.35);v.multiplyScalar(.7);hitNet(p,ROOFN,sp,true)}
      else if(prevP.z<=-GD-0.05){p.z=-GD-0.11;v.z=-Math.abs(v.z)*.3;hitNet(p,V3(0,0,-1),sp,true)}
      else if(Math.abs(prevP.x)>=GW){const sx=Math.sign(prevP.x);p.x=sx*(GW+0.11);v.x=sx*Math.abs(v.x)*.3;hitNet(p,V3(sx,0,0),sp,true)}
    }
  }
  const sp=Math.hypot(v.x,v.z)+Math.abs(v.y)*0.3;if(sp>0.01){spinAx.set(v.z,0,-v.x).normalize();ball.rotateOnWorldAxis(spinAx,sp*h/0.11)}
}
function updateNets(dt){
  if(!bulges.length&&!nets.dirty)return;
  for(const b of bulges)b.t+=dt;
  for(let i=bulges.length-1;i>=0;i--)if(bulges[i].t>2.4)bulges.splice(i,1);
  for(const N of nets){const P=N.g.attributes.position,bs=N.base,W=N.w;
    for(let i=0;i<P.count;i++){let d=0;const x=bs[i*3],y=bs[i*3+1],z=bs[i*3+2];
      for(const b of bulges){const dd=b.n.dot(N.n);if(Math.abs(dd)<0.6)continue;const q=(x-b.P.x)**2+(y-b.P.y)**2+(z-b.P.z)**2;d+=Math.sign(dd)*netAmp(b)*Math.exp(-q/0.45)}
      d*=W[i];P.setXYZ(i,x+N.n.x*d,y+N.n.y*d,z+N.n.z*d)}
    P.needsUpdate=true}
  nets.dirty=bulges.length>0;
}
function resetNets(){bulges.length=0;nets.dirty=true;updateNets(0)}

/* stadium */
const board=canvasTex(2048,64,(g,w,h)=>{g.fillStyle='#09202D';g.fillRect(0,0,w,h);g.font='900 40px "Barlow Condensed",Arial,sans-serif';g.textBaseline='middle';let x=10,i=0;while(x<w){const t='SOL SC';g.fillStyle=i%2?'#E5DA1A':'#ECE5DD';g.fillText(t,x,h/2+2);x+=g.measureText(t).width+40;g.fillStyle='#7ECAC9';g.fillRect(x-24,h/2-5,10,10);x+=10;i++}});
if(!window.Crowd){const m=new THREE.Mesh(new THREE.PlaneGeometry(44,1.0),new THREE.MeshBasicMaterial({map:board}));m.position.set(0,0.5,-5.2);scene.add(m)}   // the crowd brings its own LED boards
/* the live crowd and the Sol tifo (crowd.js); a lighter crowd on older phones */
const CROWD=window.Crowd?Crowd.create(scene,{renderer:R,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches}):null;   // full crowd; halved by qApply if the phone runs slow
{const m=new THREE.Mesh(new THREE.BoxGeometry(110,1.6,8),new THREE.MeshLambertMaterial({color:0x061620}));m.position.set(0,1.0,-7.6);scene.add(m)}
const glow=canvasTex(128,128,(g,w,h)=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,250,220,.6)');r.addColorStop(1,'rgba(255,250,220,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
for(const x of [-34,34]){bar(V3(x,0,-26),V3(x,26,-26),0.4,grey);const p=new THREE.Mesh(new THREE.BoxGeometry(6,3,0.5),new THREE.MeshBasicMaterial({color:0xfffbe8}));p.position.set(x,27,-25.6);scene.add(p);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));s.scale.set(34,34,1);s.position.set(x,27,-25);scene.add(s)}

/* ball */
const ballTex=canvasTex(512,256,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#111';for(let r=0;r<4;r++)for(let c=0;c<6;c++){const x=(c+(r%2)*.5)*w/6,y=(r+.5)*h/4;g.beginPath();for(let k=0;k<5;k++){const a=k/5*Math.PI*2-Math.PI/2;g.lineTo(x+Math.cos(a)*24,y+Math.sin(a)*20)}g.fill()}g.fillStyle='#E5DA1A';g.fillRect(0,h*.47,w,h*.06)});
const ball=new THREE.Mesh(new THREE.SphereGeometry(0.11,32,16),new THREE.MeshStandardMaterial({map:ballTex,roughness:.45}));
ball.castShadow=true;scene.add(ball);
const B={mode:'rest',t:0,dur:1,p0:V3(),c:V3(),p1:V3(),vel:V3(),inGoal:false};

/* ---------- characters ---------- */
const HANDX=['LeftHandMiddle1','LeftHandMiddle2','LeftHandMiddle3','LeftHandRing1','LeftHandRing2','LeftHandRing3','LeftHandPinky1','LeftHandPinky2','LeftHandPinky3','RightHand','RightHandMiddle1','RightHandMiddle2','RightHandMiddle3','RightHandRing1','RightHandRing2','RightHandRing3','RightHandPinky1','RightHandPinky2','RightHandPinky3'];
const CTRL=['Spine','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg'];
const P=o=>Object.assign({Spine:[0,0,0],LeftArm:[0,0,-75],RightArm:[0,0,75],LeftForeArm:[0,0,0],RightForeArm:[0,0,0],LeftUpLeg:[0,0,0],RightUpLeg:[0,0,0],LeftLeg:[0,0,0],RightLeg:[0,0,0]},o);
const POSE={
  ready:P({Spine:[20,0,0],LeftArm:[0,0,-38],RightArm:[0,0,38],LeftForeArm:[0,0,28],RightForeArm:[0,0,-28],LeftUpLeg:[-35,0,10],RightUpLeg:[-35,0,-10],LeftLeg:[55,0,0],RightLeg:[55,0,0]}),
  dive:P({LeftArm:[0,0,80],RightArm:[0,0,-80],LeftUpLeg:[-14,0,6],RightUpLeg:[-8,0,-6],LeftLeg:[25,0,0],RightLeg:[12,0,0]}),
  hop:P({LeftArm:[0,0,8],RightArm:[0,0,-8],LeftUpLeg:[-12,0,12],RightUpLeg:[-12,0,-12],LeftLeg:[25,0,0],RightLeg:[25,0,0]}),
  stand:P({Spine:[10,0,0],LeftArm:[0,0,-40],RightArm:[0,0,40],LeftForeArm:[0,0,85],RightForeArm:[0,0,-85],LeftUpLeg:[-18,0,6],RightUpLeg:[-18,0,-6],LeftLeg:[30,0,0],RightLeg:[30,0,0]}),
  back:P({Spine:[-8,0,0],LeftArm:[0,0,-12],RightArm:[0,0,55],RightUpLeg:[45,0,0],RightLeg:[95,0,0],LeftUpLeg:[-22,0,0],LeftLeg:[28,0,0]}),
  strike:P({Spine:[14,0,0],LeftArm:[0,0,-2],RightArm:[0,0,48],RightUpLeg:[-78,0,0],RightLeg:[8,0,0],LeftUpLeg:[-12,0,0],LeftLeg:[18,0,0]}),
  cheer:P({LeftArm:[0,0,70],RightArm:[0,0,-70],LeftForeArm:[0,0,20],RightForeArm:[0,0,-20]}),
  kneel:P({Spine:[-22,0,0],LeftArm:[0,0,28],RightArm:[0,0,-28],LeftForeArm:[0,0,15],RightForeArm:[0,0,-15],LeftUpLeg:[-4,0,8],RightUpLeg:[-4,0,-8],LeftLeg:[92,0,0],RightLeg:[92,0,0]}),
  tuck:P({LeftArm:[0,0,40],RightArm:[0,0,-40],LeftUpLeg:[-40,0,6],RightUpLeg:[-40,0,-6],LeftLeg:[70,0,0],RightLeg:[70,0,0]}),
  siu:P({Spine:[-12,0,0],LeftArm:[0,0,-38],RightArm:[0,0,38],LeftUpLeg:[0,0,14],RightUpLeg:[0,0,-14]}),
  plane:P({Spine:[10,0,0],LeftArm:[0,0,2],RightArm:[0,0,-2]}),
  tap:P({LeftArm:[0,0,-75],RightArm:[0,-70,40],RightForeArm:[0,-100,0]}),
  tap2:P({LeftArm:[0,0,-75],RightArm:[0,-70,40],RightForeArm:[0,-78,0]}),
  point:P({Spine:[-6,0,0],LeftArm:[0,0,-70],RightArm:[48,0,-25],RightForeArm:[0,0,0]}),
  robo1:P({LeftArm:[0,0,-75],RightArm:[0,0,75],LeftForeArm:[0,-90,0],RightForeArm:[0,90,0]}),
  robo2:P({LeftArm:[0,0,0],RightArm:[0,0,75],LeftForeArm:[0,0,90],RightForeArm:[0,90,0]}),
  robo3:P({LeftArm:[0,0,-75],RightArm:[0,0,0],LeftForeArm:[0,-90,0],RightForeArm:[0,0,-90]}),
  backP:P({Spine:[-10,0,0],LeftArm:[0,0,10],RightArm:[0,0,45],RightUpLeg:[55,0,0],RightLeg:[110,0,0],LeftUpLeg:[-25,0,0],LeftLeg:[30,0,0]}),
  strikeP:P({Spine:[18,0,0],LeftArm:[0,0,5],RightArm:[0,0,40],RightUpLeg:[-85,0,0],RightLeg:[5,0,0],LeftUpLeg:[-14,0,0],LeftLeg:[22,0,0]}),
  followP:P({Spine:[22,0,0],LeftArm:[0,0,15],RightArm:[0,0,30],RightUpLeg:[-100,0,0],RightLeg:[28,0,0],LeftUpLeg:[-5,0,0],LeftLeg:[10,0,0]}),
  backS:P({Spine:[-4,0,0],LeftArm:[0,0,-10],RightArm:[0,0,55],RightUpLeg:[35,0,-10],RightLeg:[80,0,0],LeftUpLeg:[-20,0,0],LeftLeg:[25,0,0]}),
  strikeS:P({Spine:[10,0,0],LeftArm:[0,0,-5],RightArm:[0,0,50],RightUpLeg:[-55,-35,-15],RightLeg:[12,0,0],LeftUpLeg:[-12,0,0],LeftLeg:[20,0,0]}),
  followS:P({Spine:[12,0,0],LeftArm:[0,0,-8],RightArm:[0,0,48],RightUpLeg:[-62,-35,-15],RightLeg:[18,0,0],LeftUpLeg:[-8,0,0],LeftLeg:[14,0,0]}),
  backC:P({Spine:[-2,0,0],LeftArm:[0,0,-20],RightArm:[0,0,55],RightUpLeg:[30,0,0],RightLeg:[75,0,0],LeftUpLeg:[-18,0,0],LeftLeg:[25,0,0]}),
  strikeC:P({Spine:[-8,0,0],LeftArm:[0,0,-15],RightArm:[0,0,50],RightUpLeg:[-45,0,0],RightLeg:[30,0,0],LeftUpLeg:[-10,0,0],LeftLeg:[20,0,0]}),
  followC:P({Spine:[-6,0,0],LeftArm:[0,0,-12],RightArm:[0,0,48],RightUpLeg:[-58,0,0],RightLeg:[34,0,0],LeftUpLeg:[-8,0,0],LeftLeg:[16,0,0]}),
  head:Object.assign(P({Spine:[-8,0,0],LeftArm:[0,0,40],RightArm:[0,0,-40],LeftForeArm:[0,0,130],RightForeArm:[0,0,-130]}),{_mask:['Spine','LeftArm','RightArm','LeftForeArm','RightForeArm']}),
  crouch:P({Spine:[45,0,0],LeftArm:[0,0,-80],RightArm:[0,0,80],LeftUpLeg:[-45,0,6],RightUpLeg:[-45,0,-6],LeftLeg:[65,0,0],RightLeg:[65,0,0]}),
  sulk:P({Spine:[40,0,0],LeftArm:[0,0,-70],RightArm:[0,0,70],LeftUpLeg:[-4,0,8],RightUpLeg:[-4,0,-8],LeftLeg:[92,0,0],RightLeg:[92,0,0]}),
  sulk2:P({Spine:[46,0,0],LeftArm:[0,0,-70],RightArm:[0,0,35],LeftUpLeg:[-4,0,8],RightUpLeg:[-4,0,-8],LeftLeg:[92,0,0],RightLeg:[92,0,0]}),
  hug:P({LeftArm:[0,0,-25],RightArm:[0,0,25],LeftForeArm:[0,0,115],RightForeArm:[0,0,-115],LeftUpLeg:[-25,0,6],RightUpLeg:[-25,0,-6],LeftLeg:[45,0,0],RightLeg:[45,0,0]}),
  flick:P({LeftArm:[0,0,98],RightArm:[0,0,-98],LeftUpLeg:[-14,0,6],RightUpLeg:[-8,0,-6],LeftLeg:[25,0,0],RightLeg:[12,0,0]}),
  takeL1:P({LeftArm:[0,0,-45],RightArm:[0,55,-82],RightForeArm:[0,92,0],RightHand:[-90,0,-80],RightHandMiddle1:[0,0,-85],RightHandMiddle2:[0,0,-85],RightHandMiddle3:[0,0,-85],RightHandRing1:[0,0,-85],RightHandRing2:[0,0,-85],RightHandRing3:[0,0,-85],RightHandPinky1:[0,0,-85],RightHandPinky2:[0,0,-85],RightHandPinky3:[0,0,-85],LeftUpLeg:[-10,0,38],LeftLeg:[25,0,0],RightUpLeg:[0,0,-4]}),
  takeL2:P({LeftArm:[0,0,-75],RightArm:[0,55,-82],RightForeArm:[0,92,0],RightHand:[-90,0,-80],RightHandMiddle1:[0,0,-85],RightHandMiddle2:[0,0,-85],RightHandMiddle3:[0,0,-85],RightHandRing1:[0,0,-85],RightHandRing2:[0,0,-85],RightHandRing3:[0,0,-85],RightHandPinky1:[0,0,-85],RightHandPinky2:[0,0,-85],RightHandPinky3:[0,0,-85],RightUpLeg:[-10,0,-38],RightLeg:[25,0,0],LeftUpLeg:[0,0,4]}),
  shush:P({Spine:[12,0,0],LeftArm:[0,0,-72],RightArm:[0,55,-60],RightForeArm:[0,118,0],RightHand:[-90,0,-80],RightHandMiddle1:[0,0,-85],RightHandMiddle2:[0,0,-85],RightHandMiddle3:[0,0,-85],RightHandRing1:[0,0,-85],RightHandRing2:[0,0,-85],RightHandRing3:[0,0,-85],RightHandPinky1:[0,0,-85],RightHandPinky2:[0,0,-85],RightHandPinky3:[0,0,-85]}),
  cold:P({Spine:[14,0,0],RightArm:[0,60,40],RightForeArm:[0,115,0],LeftArm:[0,-60,-40],LeftForeArm:[0,-115,0],LeftUpLeg:[-6,0,2],RightUpLeg:[-6,0,-2],LeftLeg:[12,0,0],RightLeg:[12,0,0]}),
  grid1:P({Spine:[8,0,0],LeftArm:[0,0,-55],RightArm:[0,0,70],LeftForeArm:[0,0,75],RightForeArm:[0,0,-20],LeftUpLeg:[-62,0,4],LeftLeg:[80,0,0],RightUpLeg:[0,0,-4],RightLeg:[6,0,0]}),
  grid2:P({Spine:[8,0,0],LeftArm:[0,0,-70],RightArm:[0,0,55],LeftForeArm:[0,0,20],RightForeArm:[0,0,-75],RightUpLeg:[-62,0,-4],RightLeg:[80,0,0],LeftUpLeg:[0,0,4],LeftLeg:[6,0,0]}),
  wheel:P({LeftArm:[0,0,72],RightArm:[0,0,-72],LeftUpLeg:[0,0,32],RightUpLeg:[0,0,-32]}),
  crest:P({Spine:[-6,0,0],LeftArm:[0,0,-72],RightArm:[0,62,42],RightForeArm:[0,118,0],RightHandMiddle1:[0,0,-85],RightHandMiddle2:[0,0,-85],RightHandMiddle3:[0,0,-85],RightHandRing1:[0,0,-85],RightHandRing2:[0,0,-85],RightHandRing3:[0,0,-85],RightHandPinky1:[0,0,-85],RightHandPinky2:[0,0,-85],RightHandPinky3:[0,0,-85]}),
  crest2:P({Spine:[-6,0,0],LeftArm:[0,0,-72],RightArm:[0,58,36],RightForeArm:[0,108,0],RightHandMiddle1:[0,0,-85],RightHandMiddle2:[0,0,-85],RightHandMiddle3:[0,0,-85],RightHandRing1:[0,0,-85],RightHandRing2:[0,0,-85],RightHandRing3:[0,0,-85],RightHandPinky1:[0,0,-85],RightHandPinky2:[0,0,-85],RightHandPinky3:[0,0,-85]}),
  skyKneel:P({Spine:[-22,0,0],LeftArm:[0,0,80],RightArm:[0,0,-80],RightHandMiddle1:[0,0,-85],RightHandMiddle2:[0,0,-85],RightHandMiddle3:[0,0,-85],RightHandRing1:[0,0,-85],RightHandRing2:[0,0,-85],RightHandRing3:[0,0,-85],RightHandPinky1:[0,0,-85],RightHandPinky2:[0,0,-85],RightHandPinky3:[0,0,-85],LeftHandMiddle1:[0,0,85],LeftHandMiddle2:[0,0,85],LeftHandMiddle3:[0,0,85],LeftHandRing1:[0,0,85],LeftHandRing2:[0,0,85],LeftHandRing3:[0,0,85],LeftHandPinky1:[0,0,85],LeftHandPinky2:[0,0,85],LeftHandPinky3:[0,0,85],LeftUpLeg:[-4,0,8],RightUpLeg:[-4,0,-8],LeftLeg:[92,0,0],RightLeg:[92,0,0]}),
  roar:P({Spine:[-16,0,0],LeftArm:[0,0,58],RightArm:[0,0,-58],LeftForeArm:[0,0,75],RightForeArm:[0,0,-75],LeftUpLeg:[0,0,10],RightUpLeg:[0,0,-10]})
};
const tmpE=new THREE.Euler(),tmpQ=new THREE.Quaternion();
function makeChar(g,isGhost){
  const ch={root:g.scene,mixer:new THREE.AnimationMixer(g.scene),actions:{},bones:{},rest:{},cur:{},target:null,w:0,wt:0,rate:12,scale:1};
  g.scene.traverse(o=>{if(o.isMesh||o.isSkinnedMesh){o.castShadow=!isGhost;o.frustumCulled=false}});
  if(isGhost)g.scene.traverse(o=>{if(o.isSkinnedMesh)o.material=new THREE.MeshBasicMaterial({color:0x2f7bff,transparent:true,opacity:.5,depthWrite:false})});
  else{Looks.prepare(ch);ch.chest=g.scene.getObjectByName('mixamorigSpine2')}
  for(const a of g.animations)ch.actions[a.name]=ch.mixer.clipAction(a);
  for(const n of CTRL.concat(['LeftHand'],HANDX)){const b=g.scene.getObjectByName('mixamorig'+n);ch.bones[n]=b;ch.rest[n]=b.rotation.clone();if(!ch.cur[n])ch.cur[n]=[0,0,0]}
  for(const n of CTRL)ch.cur[n]=POSE.ready[n].slice();
  scene.add(g.scene);play(ch,'idle',0);return ch;
}
function play(ch,name,fade=.2){const a=ch.actions[name];if(ch.act===a)return;a.reset().setEffectiveWeight(1).fadeIn(fade).play();if(ch.act)ch.act.fadeOut(fade);ch.act=a}
function pose(ch,p,w=1,rate=12){if(p)ch.target=p;ch.wt=w;ch.rate=rate}
function applyPose(ch,dt){
  const k=1-Math.exp(-dt*ch.rate);ch.w+=(ch.wt-ch.w)*k;
  if(ch.w<0.002||!ch.target)return;
  const mk=ch.target._mask;
  for(const n in ch.target){if(n==='_mask'||!ch.bones[n])continue;if(mk&&!mk.includes(n))continue;const c=ch.cur[n],t=ch.target[n];for(let i=0;i<3;i++)c[i]+=(t[i]-c[i])*k;
    const r=ch.rest[n];tmpE.set(r.x+rad(c[0]),r.y+rad(c[1]),r.z+rad(c[2]));tmpQ.setFromEuler(tmpE);ch.bones[n].quaternion.slerp(tmpQ,ch.w)}
}
function handsPos(ch,out){const a=V3(),b=V3();ch.bones.LeftHand.getWorldPosition(a);ch.bones.RightHand.getWorldPosition(b);return out.copy(a).add(b).multiplyScalar(.5)}
let shooter,keeper,ghost;
const K={mode:'idle',t:0,dur:1,from:null,to:null,s:1};
/* ---------- goal celebrations (one at random) and the keeper roar ---------- */
const CEL={on:false,type:'',t:0,p0:V3(),step:-1};
const CELEBS=['slide','spin','plane','flip','takeL','griddy','cold','sky','hiphop','wave','swing','runman','hiphop1','hiphop2','uprock'];
const CLIPCEL=['flip','hiphop','wave','swing','runman','hiphop1','hiphop2','uprock'];   // motion-captured (Mixamo) celebrations
function startCeleb(){let pool=CELEBS;if(!SK.ready)pool=CELEBS.filter(c=>c==='flip'||!CLIPCEL.includes(c));Object.assign(CEL,{on:true,type:window.__forceCeleb||pool[(Math.random()*pool.length)|0],t:0,step:-1,clip:false});CEL.p0.copy(shooter.root.position);CEL.h0=shooter.root.rotation.y}
function startRoar(){if(K.mode==='clip'){K.pending='roar';return}if(B.mode==='held')B.hug=false;K.mode='roar';K.t=0;K.from={x:keeper.root.position.x,y:keeper.root.position.y,r:keeper.root.rotation.z};pose(keeper,POSE.roar,1,7)}
const face=(r,dx,dz)=>{r.rotation.y=Math.atan2(dx,dz)};
/* shooter reactions: hands on head after a miss, crouch after a save */
const SR={on:false,type:'',t:0};
function startSR(type){Object.assign(SR,{on:true,type,t:0});
  // after a miss: sometimes the motion-captured slump, sometimes hands on head
  if(type==='miss'&&SK.clips.sr_defeated&&(window.__forceClip||Math.random()<0.5)&&skPlay('sr_defeated',0,shooter.root.rotation.y,shooter.root.position.clone(),()=>{if(!CEL.on)play(shooter,'idle',.35)}))return;
  play(shooter,'idle',.3);pose(shooter,POSE.head,1,9)}
function srTick(dt){if(!SR.on)return;SR.t+=dt;const r=shooter.root;
}
function keeperSulk(){
  if(K.mode==='clip'){K.pending='sulk';return}
  const down=K.mode==='down'||K.mode==='land'||K.mode==='dive';
  if(down&&gxPlay('standup',K.s<0,()=>pose(keeper,POSE.head,1,8)))return;   // gets up off the grass
  if(!down&&gxSulk())return;
  if(K.mode==='down'||K.mode==='land'||K.mode==='dive'){K.mode='getup';K.t=0;K.from={x:keeper.root.position.x,y:keeper.root.position.y,r:keeper.root.rotation.z}}
  else K.mode='idle2';
  play(keeper,'idle',.3);pose(keeper,POSE.head,1,8)
}
const turnTo=(r,a,k)=>{let d=a-r.rotation.y;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;r.rotation.y+=d*k};
function celebTick(dt){
  if(!CEL.on)return;CEL.t+=dt;const t=CEL.t,r=shooter.root,sc=shooter.scale||1,p0=CEL.p0;
  const run=(A,B,u)=>{r.position.lerpVectors(A,B,u);const y=Math.atan2(B.x-A.x,B.z-A.z);let d=y-r.rotation.y;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;r.rotation.y+=d*Math.min(1,dt*9)};
  if(CEL.type==='slide'){const B=V3(1.5,0,12.4),C=V3(2.5,0,13.5);
    if(t<0.6){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.6)}
    else{play(shooter,'idle',.2);pose(shooter,POSE.kneel,1,16);const u=easeOut(Math.min((t-0.6)/0.9,1));r.position.lerpVectors(B,C,u);face(r,C.x-B.x,C.z-B.z);r.position.y=-0.5*sc*Math.min(1,(t-0.6)/0.18)}}
  else if(CEL.type==='spin'){const B=V3(1.1,0,12.7);
    if(t<0.55){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.55);CEL.h1=r.rotation.y}
    else if(t<1.15){const u=(t-0.55)/0.6;play(shooter,'idle',.15);pose(shooter,POSE.tuck,1,14);r.position.y=Math.sin(Math.PI*u)*0.6*sc;r.rotation.y=lerp(CEL.h1,Math.PI*2,easeIO(u))}
    else{r.position.y=0;r.rotation.y=0;pose(shooter,POSE.siu,1,22)}}
  else if(CEL.type==='plane'){const u=Math.min(t/2.0,1),a=u*Math.PI*0.75;
    if(u<1){play(shooter,'run',.2);pose(shooter,POSE.plane,1,10);const x=p0.x+2.4*Math.sin(a),z=p0.z+0.7*(1-Math.cos(a));face(r,Math.cos(a)*2.4,Math.sin(a)*0.7);r.position.set(x,0,z);r.rotation.z=0.3*Math.sin(t*5)}
    else{play(shooter,'idle',.3);r.rotation.z*=0.85;pose(shooter,POSE.cheer,1,8)}}
  else if(CEL.type==='badge'){const B=V3(0.5,0,12.9);
    if(t<0.7){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.7)}
    else{play(shooter,'idle',.25);turnTo(r,0,Math.min(1,dt*8));
      if(t<1.6){const k=Math.floor((t-0.7)/0.2);pose(shooter,k%2?POSE.tap2:POSE.tap,1,22)}else pose(shooter,POSE.point,1,12)}}
  else if(SK.ready&&CLIPCEL.includes(CEL.type)){
    const side=CEL.type==='swing',B=side?V3(-2.2,0,12.9):V3(0.5,0,12.8);
    if(!CEL.clip){if(t<0.5){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.5)}
      else{CEL.clip=true;skPlay('cel_'+CEL.type,0,side?Math.PI/2:0,shooter.root.position.clone(),null)}}}
  else if(CEL.type==='flip'){const B=V3(0.7,0,12.7),c=0.95*sc;
    if(t<0.5){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.5)}
    else if(t<0.75){play(shooter,'idle',.15);turnTo(r,0,Math.min(1,dt*14));pose(shooter,POSE.tuck,1,10);r.position.y=0;CEL.fz=r.position.z}
    else if(t<1.55){const u=(t-0.75)/0.8,th=-Math.PI*2*easeIO(u),ya=Math.sin(Math.PI*u)*1.0*sc;r.rotation.y=0;pose(shooter,POSE.tuck,1,22);
      r.rotation.x=th;r.position.y=ya+c-c*Math.cos(th);r.position.z=CEL.fz-c*Math.sin(th)}
    else{r.rotation.x=0;r.position.y=0;r.position.z=CEL.fz;pose(shooter,POSE.cheer,1,12)}}
  else if(CEL.type==='takeL'){const B=V3(0.4,0,12.8);
    if(t<0.5){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.5)}
    else{play(shooter,'idle',.2);turnTo(r,0,Math.min(1,dt*8));const k=Math.floor((t-0.5)/0.3);pose(shooter,k%2?POSE.takeL2:POSE.takeL1,1,24);r.position.y=Math.abs(Math.sin((t-0.5)/0.3*Math.PI))*0.09*sc}}
  else if(CEL.type==='crest'){const B=V3(0.5,0,12.8);
    if(t<0.55){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.55)}
    else{play(shooter,'idle',.25);turnTo(r,0,Math.min(1,dt*8));const k=Math.floor((t-0.55)/0.28);pose(shooter,k<6&&k%2?POSE.crest2:POSE.crest,1,18)}}
  else if(CEL.type==='sky'){const B=V3(0.6,0,12.6);
    if(t<0.6){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.6)}
    else{play(shooter,'idle',.2);turnTo(r,0,Math.min(1,dt*8));pose(shooter,POSE.skyKneel,1,12);r.position.y=-0.5*sc*Math.min(1,(t-0.6)/0.3)}}
  else if(CEL.type==='shush'){const B=V3(0.5,0,12.8);
    if(t<0.55){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.55)}
    else{play(shooter,'idle',.25);turnTo(r,0,Math.min(1,dt*8));pose(shooter,POSE.shush,1,10);r.position.z+=Math.max(0,1.4-t)*dt*0.3}}
  else if(CEL.type==='griddy'){const B=V3(0.3,0,13.0);
    play(shooter,'idle',.2);const u=Math.min(t/1.8,1);r.position.lerpVectors(p0,B,u);turnTo(r,0,Math.min(1,dt*8));
    const k=Math.floor(t/0.24);pose(shooter,k%2?POSE.grid2:POSE.grid1,1,30);r.position.y=Math.abs(Math.sin(t/0.24*Math.PI))*0.07*sc}
  else if(CEL.type==='cold'){const B=V3(0.4,0,12.7);
    if(t<0.55){play(shooter,'run',.15);pose(shooter,null,0,8);run(p0,B,t/0.55)}
    else{play(shooter,'idle',.25);pose(shooter,POSE.cold,1,10);const j=Math.sin(t*55)*0.035;r.rotation.y+=(0-r.rotation.y)*Math.min(1,dt*6);r.rotation.y+=j;r.position.y=Math.abs(Math.sin(t*40))*0.012}}
  else if(CEL.type==='wheel'){const c=0.95*sc;
    if(t<0.3){play(shooter,'idle',.15);turnTo(r,0,Math.min(1,dt*12));pose(shooter,POSE.wheel,1,14);CEL.wx=r.position.x;r.rotation.z=0}
    else if(t<1.2){const u=easeIO((t-0.3)/0.9),th=-Math.PI*2*u;r.rotation.y=0;pose(shooter,POSE.wheel,1,20);r.rotation.z=th;r.position.x=CEL.wx+1.6*u+c*Math.sin(th);r.position.y=c-c*Math.cos(th)+Math.sin(Math.PI*u)*0.15}
    else{r.rotation.z=0;r.position.y=0;r.position.x=CEL.wx+1.6;pose(shooter,POSE.cheer,1,12)}}
  else if(CEL.type==='robot'){
    play(shooter,'idle',.2);turnTo(r,0,Math.min(1,dt*6));
    if(t>0.3){const k=Math.floor((t-0.3)/0.3);if(k!==CEL.step){CEL.step=k;pose(shooter,[POSE.robo1,POSE.robo2,POSE.robo1,POSE.robo3][k%4],1,45);r.rotation.y=(k%2?0.75:-0.75)}}}
}

/* ---------- game state ---------- */
const S={replays:0,replayOn:false,mode:'cpu',names:['You','CPU'],k:[[],[]],turn:0,shot:null,hist:[],hhist:[],phase:'menu',aimT0:0,powT0:0,x:0,p:.5,ready:false,rand:Math.random,online:null,
  kp:null};
const human=t=>S.mode==='pvp'||(S.mode==='online'?t===S.online.me:t===0);
const goals=t=>S.k[t].filter(Boolean).length;
const sudden=()=>Math.min(S.k[0].length,S.k[1].length)>=5;
function winner(){return SolRules.penWinner(S.k[0],S.k[1])}
/* how much is riding on the kick being taken: 1 in sudden death or when this kick can settle it, lower early on */
function pressure(){if(S.mode==='target'||S.mode==='wood')return 0.35;if(sudden())return 1;
  const k=[S.k[0].slice(),S.k[1].slice()],a=k[S.turn];a.push(true);const g=SolRules.penWinner(k[0],k[1]);a[a.length-1]=false;const m=SolRules.penWinner(k[0],k[1]);
  return g>=0||m>=0?1:0.25+0.45*Math.min(1,S.k[S.turn].length/4)}
function render(){
  const slots=Math.max(5,S.k[0].length+(S.turn===0?1:0),S.k[1].length+(S.turn===1?1:0));
  for(const t of [0,1]){let h='';for(let i=0;i<slots;i++){const r=S.k[t][i];h+=`<span class="dot ${r===true?'g':r===false?'x':''} ${t===S.turn&&i===S.k[t].length&&S.phase!=='over'?'now':''}"></span>`}
    $('d'+t).innerHTML=h;$('s'+t).textContent=goals(t);$('n'+t).innerHTML=pc(S.names[t])}
  $('m1').innerHTML=sudden()?'<b>Sudden death</b>':`Kick ${Math.min(S.k[S.turn].length+1,5)} of 5`;
  $('m2').innerHTML=pc(`${S.names[S.turn]} shooting`);
}
function pc(str){return esc(str).replace(/Player ([12])/g,(m,n)=>`<span class="pn" style="color:${Looks.TEAMS[n-1].text}">${m}</span>`)}
/* first-time hints: a finger shows the kick taps and the keeper dive, once per phone */
let tipSeen={};try{tipSeen=JSON.parse(localStorage.getItem('solShootTips')||'{}')||{}}catch(e){}
let demoT=null,demoOn=false;
function tipShow(text,kind){const t=$('tip');t.querySelector('.tipT').textContent=text;t.className='on '+kind}
function tipMark(k){if(tipSeen[k])return;tipSeen[k]=true;try{localStorage.setItem('solShootTips',JSON.stringify(tipSeen))}catch(e){}}
/* hints are for brand-new players: anyone with games already played on this phone skips them */
function tipsDone(){tipMark('kick');tipMark('keep')}
try{const r=JSON.parse(localStorage.getItem('solShootRec')||'null'),ks=['solShootWood','solShootTP30','solShootTP30_ethan','solShootTP30_colin'];
  if((r&&(r.w||r.l))||ks.some(k=>+localStorage.getItem(k)>0))tipSeen.kick=tipSeen.keep=true}catch(e){}
function tipHide(learned){const t=$('tip');if(learned&&t.classList.contains('on'))tipMark(learned);
  t.className='';if(demoOn){demoOn=false;clearInterval(demoT);ghost.root.visible=false}}
function startDemo(){demoOn=true;const t0=performance.now();
  demoT=setInterval(()=>{if(S.phase!=='keep')return tipHide();const p=((performance.now()-t0)/1700)%1,e=p<.18?0:p>.72?1:(p-.18)/.54,s=e*e*(3-2*e);showGhost({x:-2.4*s,y:0.45+0.35*s})},33)}
function hint(t,s){$('hT').innerHTML=pc(t);$('hS').textContent=s||'';$('hint').classList.toggle('off',!t)}
function banner(t,s,good){const b=$('bT');b.textContent=t;b.className=good?'good':'';$('bS').textContent=s;$('banner').classList.add('on')}
function cover(t,s,btn,fn){$('cvT').innerHTML=pc(t);$('cvS').innerHTML=pc(s);$('cvB').textContent=btn;$('cvB').onclick=()=>{$('cov').classList.remove('on');fn()};$('cov').classList.add('on')}

/* ---------- shot model ---------- */
const XMAX=4.6,tyOf=p=>0.2+p*2.75;
function makeShot(x,p){const s=SolRules.makeShot(x,p);s.T=V3(s.T.x,s.T.y,0);return s}
function cpuShot(){
  const r=Math.random(),m=sudden()?.14:.09;
  if(r<.13)return makeShot((Math.random()-.5)*1.2,Math.random()*.25);
  const s=Math.random()<.5?-1:1,x=Math.random();
  if(x<m)return Math.random()<.5?makeShot(s*(3.9+Math.random()*.5),Math.random()*.7):makeShot(s*(1.5+Math.random()*1.6),.83+Math.random()*.15);
  return makeShot(s*(1.2+Math.random()*2.15),.03+Math.random()*.74);
}
/* keeper choice is a point on the goal: {x,y} */
function cpuKeep(){if(window.__forceKeep&&S.shot)return window.__forceKeep(S.shot);if(window.__forceSave&&S.shot)return{x:S.shot.T.x,y:S.shot.T.y};if(window.__forceGoal){const sx=S.shot?S.shot.T.x:0;return {x:sx>0?-2.2:2.2,y:1.0}}
  const w={L:1,M:.45,R:1};for(const d of S.hist.slice(-4))w[d]+=1.2;
  let r=Math.random()*(w.L+w.M+w.R),side='M';for(const d of ['L','M','R'])if((r-=w[d])<0){side=d;break}
  const hi=S.hhist.slice(-4).filter(h=>h==='high').length,y=Math.random()<(.35+hi*.1)?1.5+Math.random()*.8:0.35+Math.random()*.9;
  if(side==='M')return{x:(Math.random()-.5)*.8,y};
  return{x:(side==='R'?1:-1)*(1.4+Math.random()*1.8),y};
}
const isCentral=SolRules.isCentral,outcome=SolRules.outcome;

/* ---------- kick flow ---------- */
/* the ball the kicker brought from the Ball Locker: yours on your kicks, your friend's on theirs online, the Classic for the CPU and Player 2 */
function ballFor(t){const L=Balls.load();
  if(S.mode==='online'&&S.online&&S.online.view){const me=S.online.me;if(t===me)return L.eq;const o=(S.online.view.players||[])[1-me];return Balls.cleanBall(o&&o.ball)}
  if(S.mode==='cpu'||S.mode==='pvp')return t===0?L.eq:{id:'classic'};
  return L.eq}
function applyBall(){if(!window.Balls||!Balls.ok)return;const tex=Balls.texture(ballFor(S.turn),512);if(ball.material.map!==tex){ball.material.map=tex;ball.material.needsUpdate=true}}
if(window.Balls)Balls.ready.then(()=>applyBall());
function resetScene(){
  B.mode='rest';ball.position.copy(SPOT);ball.rotation.set(0,0,0);B.inGoal=false;applyBall();
  Looks.setLook(shooter,S.turn,false);Looks.setLook(keeper,1-S.turn,true);
  {const gh=Looks.TEAMHEX[1-S.turn];ghost.root.traverse(o=>{if(o.isSkinnedMesh)o.material.color.setHex(gh)});S.ghostRGB=1-S.turn?'229,218,26':'47,123,255'}
  gkStop();keeper.root.position.set(0,-0.11,KEEP_Z);keeper.root.rotation.set(0,0,0);K.mode='idle';K.pending=null;keeper.root.visible=S.mode==='cpu'||S.mode==='pvp'||S.mode==='online';tgt.visible=S.mode==='target';
  play(keeper,'idle',.01);pose(keeper,POSE.ready,1,20);keeper.w=1;
  const st0=S.mode==='target'||S.mode==='wood'?TP0:S0;shooter.root.position.copy(st0);shooter.root.rotation.set(0,Math.atan2(SPOT.x-st0.x,SPOT.z-st0.z),0);
  play(shooter,'idle',.01);pose(shooter,null,0);shooter.w=0;ghost.root.visible=false;
  CEL.on=false;SR.on=false;SM.on=false;S.hopT=-1;shooter.root.rotation.x=0;B.hug=false;B.heldT=0;B.contain=false;resetNets();camPush.v=0;$('banner').classList.remove('on');$('pow').classList.remove('on');
}
function startKick(){
  resetScene();if(S.mode==='target'){tpHud();aimPhase();return}
  if(S.mode==='wood'){wdHud();if(WD.pvp)cover(`${S.names[S.turn]}'s shot`,WD.sd?'Sudden death: hit the crossbar.':`Next up: ${PARTNAME[wdNext(S.turn)]}.`,`I'm ${S.names[S.turn]}, ready`,aimPhase);else aimPhase();return}render();const sh=S.turn,kp=1-sh;S.phase='wait';
  if(human(sh)){
    if(S.mode==='pvp')cover(`${S.names[sh]} shoots`,`${S.names[kp]}, look away from the screen.`,`I'm ${S.names[sh]}, ready`,aimPhase);
    else aimPhase();
  }else if(S.mode==='online')keepPhase();
  else{S.shot=cpuShot();keepPhase()}
}
function aimPhase(){if(!tipSeen.kick&&!S.attract){tipShow(S.mode==='target'?'Tap to shoot':'Tap to aim','tap');tipMark('kick')}S.phase='aimDir';S.aimT0=performance.now();if(S.mode==='wood'){WD.clock=WDT;WD.clockOn=true;WD.lastTick=WDT+1;newWind();wdWindUI()}hint(S.mode==='target'?'Tap to shoot':'Tap to pick your side','')}
function tapAim(){
  SFX.click();
  if(S.phase==='aimPow'||(S.phase==='aimDir'&&S.mode==='target'))tipHide('kick');
  else if(S.phase==='aimDir'&&$('tip').classList.contains('on'))tipShow('Tap for power','tap');
  if(S.phase==='aimDir'&&S.mode==='target'){S.phase='wait';hint('');const sh={d:S.x<0?'L':'R',q:'normal',band:S.ty<0.9?'low':S.ty<1.7?'mid':'high',T:V3(S.x,S.ty,0)};S.shot=sh;TP.flying=true;tpKick(sh);return}
  if(S.phase==='aimDir'){S.phase='aimPow';S.powT0=performance.now();$('pow').classList.add('on');hint('Tap to set power','Low stays low. Too much flies over.');return}
  if(S.phase!=='aimPow')return;
  $('pow').classList.remove('on');S.phase='wait';hint('');
  if(S.mode==='wood'){wdKick(S.x,tyOf(S.p));return}
  const sh=makeShot(S.x,S.p);S.shot=sh;
  if(S.mode==='target'){TP.flying=true;tpKick(sh);return}
  if(S.mode==='online')return window.OnlinePlay.shot(S.x,S.p);
  if(S.mode==='cpu'&&S.turn===0){S.hist.push(sh.d);S.hhist.push(sh.band==='high'?'high':'low')}
  const kp=1-S.turn;
  if(human(kp)){if(S.mode==='pvp')cover(`Pass to ${S.names[kp]}`,`${S.names[kp]} is in goal. ${S.names[S.turn]}, no peeking.`,`I'm ${S.names[kp]}, in goal`,keepPhase);else keepPhase()}
  else playKick(cpuKeep());
}
function keepPhase(){if(!tipSeen.keep&&!S.attract){tipShow('Hold and slide to dive','drag');startDemo();tipMark('keep')}S.phase='keep';hint(S.mode==='pvp'?`${S.names[1-S.turn]}, you're in goal`:"You're in goal",'Slide left, right or up to aim. Let go to dive.')}

const tl={t:0,ev:[],on:false};
function playKick(kp){tipHide(S.phase==='keep'?'keep':null);
  S.phase='play';hint('');ghost.root.visible=false;S.kp=null;const sh=S.shot;let out=outcome(sh,kp);if(S.mode==='online'&&S.srvGoal!=null&&out.goal!==S.srvGoal)out={...out,goal:S.srvGoal};
  const st=sh.q==='panenka'?'C':(sh.q==='normal'&&sh.band==='low')?'S':'P';
  const RUN=0.8,CON=RUN+0.1,FLY=sh.q==='panenka'?1.05:sh.q==='bins'?0.62:sh.q==='over'?0.6:0.56;
  const mc=SK.ready&&SK.useKick;SFX.whistle();SFX.runUp();
  if(!mc){play(shooter,'run',.15);shooter.actions.run.timeScale=0.95}
  tl.t=0;tl.on=true;tl.run=mc?-1:RUN;
  tl.ev=[
    ...(mc?[[CON-SK.TC,()=>kickStart(0,CON-SK.TC)]]:[[RUN-0.17,()=>pose(shooter,POSE['back'+st],1,18)],[RUN,()=>pose(shooter,POSE['strike'+st],1,st==='C'?20:34)],[CON+0.16,()=>pose(shooter,POSE['follow'+st],1,14)]]),
    [CON,()=>{SFX.kick(st);launch(sh,FLY);camPush.v=1;if(!mc){play(shooter,'idle',.35);if(st==='P')S.hopT=0}}],
    [CON+FLY+0.3,()=>{if(['miss','post','over'].includes(sh.q))startSR('miss')}],
    [CON+FLY+0.5,()=>{if(out.save&&!out.goal)startSR('saved')}],
    [CON+FLY+0.6,()=>{if(out.goal)keeperSulk();else if(!out.save&&K.mode!=='clip')pose(keeper,POSE.cheer,1,8)}],
    [CON+0.07,()=>keeperGo(kp,sh,out,FLY-0.07)],
    [CON+FLY,()=>arrive(sh,out)],
    [CON+0.65,()=>{if(!SR.on&&!CEL.on)pose(shooter,null,0,5)}],
    [CON+FLY+0.2,()=>result(out)],
    [CON+FLY+0.35,()=>{if(out.goal)startCeleb()}],
    [CON+FLY+0.75,()=>{if(!out.goal&&out.save)keeperSave()}],
    [CON+FLY+(S.attract?(out.goal?2.6:2.2):out.goal?3.4:out.save?3.0:2.5),()=>{tl.on=false;next()}]
  ];
  tl.ev.sort((p,q)=>p[0]-q[0]);
}
function launch(sh,dur){
  B.mode='fly';B.t=0;B.dur=dur;B.p0.copy(SPOT);B.p1.copy(sh.T);
  const mid=SPOT.clone().lerp(sh.T,.5);
  if(sh.q==='panenka')mid.y=3.3;else mid.y=Math.max(SPOT.y,sh.T.y)*.62+0.35;
  B.c.copy(mid);
}
function arrive(sh,out){
  const s=sh.T.x>=0?1:-1,dir=B.p1.clone().sub(B.c).normalize();
  if(out.save==='catch'||out.save==='stand'||out.save==='smother'){SFX.thud(.7);B.mode='held';B.heldT=0;B.hug=out.save==='smother';if(B.hug&&K.mode!=='clip')pose(keeper,POSE.hug,1,16);return}
  B.mode='phys';
  if(out.save==='parry'||out.save==='tip'||out.save==='tipM')SFX.slap();
  if(out.save==='parry'){B.vel.set(s*6.5,1.6,3.6);if(K.mode!=='clip'){pose(keeper,POSE.flick,1,40);setTimeout(()=>pose(keeper,POSE.dive,1,10),160)}}
  else if(out.save==='tip'||out.save==='tipM'){B.vel.set(s*0.5,5.6,-3.6);if(K.mode!=='clip'){pose(keeper,POSE.flick,1,40);setTimeout(()=>pose(keeper,POSE.dive,1,10),160)}}
  else if(sh.q==='post'){B.vel.set(-s*2,0.6,5.5);SFX.post()}
  else if(out.goal){B.vel.copy(dir).multiplyScalar(sh.q==='panenka'?6:13);B.inGoal=true}
  else B.vel.copy(dir).multiplyScalar(16);
}
/* where a dive ends up: used by the real keeper and by the ghost preview */
function diveTo(tx,ty){
  const s=tx>=0?1:-1,ax=clamp(Math.abs(tx),0.9,3.2),y=clamp(ty,0.25,2.35);
  const rx=clamp(ax*.42,0.3,1.6),j=clamp(y-1.25,0,0.6);
  const a=clamp(Math.atan2(ax-rx,Math.max(y-j,0.05)),0.25,1.45);
  return{x:s*rx,y:j,r:-s*a,s};
}
/* ---------- motion-captured keeper (Mixamo clips) ---------- */
const GK={ready:false,clips:{},act:null,cur:null};
const GKDEF={dive0:{s0:0.4,tc:1.02,side:1},dive1:{s0:0.4,tc:1.02,side:-1},block:{s0:0.3,tc:1.0,side:1},catch:{s0:0.3,tc:0.85,side:0}};
/* ---------- shooter mocap clips: penalty kick + celebrations ---------- */
const SK={ready:false,useKick:false,clips:{},TC:0.72,H:Math.PI,koff:V3(),A:V3()};
const SM={on:false};
function skLoad(){
  Promise.all(['kick','cel_hiphop','cel_wave','cel_swing','cel_flip','cel_runman','cel_hiphop1','cel_hiphop2','cel_uprock','sr_defeated'].map(n=>fetch(`vendor/${n}.json`).then(r=>r.json()).then(j=>{
    const c=THREE.AnimationClip.parse(j);c.name='sk_'+n;
    // Mixamo loop frames snap the root back to the start on the last frame: hold the previous one instead
    for(const k of ['X','Z']){const v=j.rm[k],L=v.length;for(let i=L-1;i>0&&Math.abs(v[i]-v[i-1])>0.004;i--)v[i]=v[i-1]}
    SK.clips[n]={clip:c,T:j.rm.T,X:j.rm.X,Z:j.rm.Z,dur:c.duration};
  }))).then(()=>{const go=()=>{if(!shooter||!S.ready)return setTimeout(go,120);kickPrep();SK.ready=true;if(S.phase==='menu'||S.attract)resetScene()};go()}).catch(e=>console.warn('shooter clips not loaded',e));
}
function skF(){return 100*Math.abs(shooter.root.scale.y)}
function skOff(c,t,H,out){t=Math.min(Math.max(t,c.T[0]),c.T[c.T.length-1]-1e-4);const f=skF(),z=gkAt(c,c.Z,t)-c.Z[0],x=gkAt(c,c.X,t)-c.X[0];return out.set(Math.sin(H)*z*f+Math.cos(H)*x*f,0,Math.cos(H)*z*f-Math.sin(H)*x*f)}
function kickPrep(){
  const c=SK.clips.kick,r=shooter.root,p0=r.position.clone(),r0=r.rotation.y;
  const m=new THREE.AnimationMixer(r),a=m.clipAction(c.clip);a.play();r.position.set(0,0,0);r.rotation.set(0,SK.H,0);m.setTime(SK.TC);r.updateMatrixWorld(true);
  let toe=null;r.traverse(o=>{if(o.isBone&&/RightToe_End$/.test(o.name))toe=o});toe.getWorldPosition(SK.koff);SK.koff.y=0;
  a.stop();m.uncacheRoot(r);r.position.copy(p0);r.rotation.y=r0;
  // root at contact puts the toe on the ball: A + off(TC) + koff = ball
  const oc=skOff(c,SK.TC,SK.H,V3());SK.A.set(SPOT.x,0,SPOT.z).sub(SK.koff).sub(oc);
  if(SK.useKick){TP0.copy(SK.A).add(skOff(c,SK.TC-0.18,SK.H,V3()));TP0.y=0}
}
function skPlay(name,t0,H,A,after,sync){
  const c=SK.clips[name];if(!c)return false;const a=shooter.mixer.clipAction(c.clip);
  a.reset();a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.time=t0;a.timeScale=1;a.setEffectiveWeight(1).fadeIn(0.1).play();
  if(shooter.act&&shooter.act!==a)shooter.act.fadeOut(0.1);shooter.act=a;pose(shooter,null,0,40);
  const r=shooter.root;Object.assign(SM,{on:true,c,a,H,t0,A:A.clone(),after,sync:sync??null,bl:V3(r.position.x-A.x,0,r.position.z-A.z),r0:r.rotation.y});
  if(SM.bl.length()>1.5){SM.bl.set(0,0,0);SM.r0=H}r.rotation.set(0,SM.r0,0);skTick();return true;
}
const _sk=V3();
function skTick(){
  if(!SM.on)return;const a=SM.a,c=SM.c;
  if(shooter.act!==a){SM.on=false;return}
  if(SM.sync!=null&&tl.on){a.time=Math.min(c.dur,SM.t0+Math.max(0,tl.t-SM.sync));shooter.mixer.update(0)}
  skOff(c,a.time,SM.H,_sk).sub(skOff(c,SM.t0,SM.H,V3()));const u=easeIO(clamp((a.time-SM.t0)/0.35,0,1));
  shooter.root.position.set(SM.A.x+_sk.x+SM.bl.x*(1-u),0,SM.A.z+_sk.z+SM.bl.z*(1-u));
  let d=SM.H-SM.r0;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;shooter.root.rotation.y=SM.r0+d*u;
  if(a.time>=c.dur-0.02){SM.on=false;const f=SM.after;SM.after=null;f&&f()}
}
function kickStart(t0,sync){skPlay('kick',t0,SK.H,V3().copy(SK.A).add(skOff(SK.clips.kick,t0,SK.H,V3())),()=>{if(!SR.on&&!CEL.on)play(shooter,'idle',.35)},sync)}
/* extra keeper clip (Mixamo): getting up off the grass */
const GX={};Object.defineProperty(GX,'n',{value:0,writable:true,enumerable:false});
function gxLoad(){['standup'].forEach(n=>fetch(`vendor/gk_${n}.json`).then(r=>r.json()).then(j=>{const c=THREE.AnimationClip.parse(j);c.name='gx_'+n;GX[n]=c}).catch(e=>console.warn('keeper clip not loaded',e)))}
function gxSulk(){return false}   // conceding: always the hands-on-head reaction
// a save: the roar, or one of the dance celebrations, at random
const KCEL=['cel_hiphop','cel_wave','cel_runman','cel_hiphop1','cel_hiphop2','cel_uprock'];
function keeperSave(){
  if(K.mode==='clip'){K.pending='roar';return}
  const opts=KCEL.filter(n=>SK.clips[n]),f=window.__forceKeeperCeleb;
  const pick=f!==undefined?f:(Math.random()<1/(opts.length+1)?null:opts[(Math.random()*opts.length)|0]);
  if(pick&&SK.clips[pick]){if(B.mode==='held')B.hug=false;if(gxPlay(SK.clips[pick].clip,false,null))return}
  startRoar();
}
const GXA=new Set();   // every extra clip action on the keeper, so a new kick can stop them all
function gxPlay(n,mirror,after){
  const c=typeof n==='string'?GX[n]:n;if(!c||!keeper)return false;
  if(GK.act){GK.act.stop();GK.act=null}GK.cur=null;
  const a=keeper.mixer.clipAction(c);GXA.add(a);a.reset();a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.setEffectiveWeight(1).fadeIn(0.25).play();
  if(keeper.act&&keeper.act!==a)keeper.act.fadeOut(0.25);keeper.act=a;pose(keeper,null,0,40);keeper.w=0;
  const r=keeper.root;r.scale.x=(mirror?-1:1)*Math.abs(r.scale.x);r.rotation.z=0;r.position.y=0;
  K.mode='gx';K.gx={a,c,after};GX.n=(GX.n||0)+1;return true;
}
function gxTick(){
  if(K.mode!=='gx')return;const g=K.gx;
  if(g.a.time>=g.c.duration-0.02||!g.a.isRunning()){
    K.mode='idle2';g.a.fadeOut(0.35);keeper.act=null;play(keeper,'idle',0.35);K.gx=null;
    setTimeout(()=>{if(K.mode!=='gx')keeper.root.scale.x=Math.abs(keeper.root.scale.x)},350);
    const f=g.after;f&&f();
  }
}
function gkLoad(){
  Promise.all(Object.keys(GKDEF).map(n=>fetch(`vendor/gk_${n}.json`).then(r=>r.json()).then(j=>{
    const c=THREE.AnimationClip.parse(j);c.name='gk_'+n;const rm=j.rm;
    GK.clips[n]={clip:c,T:rm.T,X:rm.X,Y:rm.Y,Z:rm.Z,...GKDEF[n]};
  }))).then(()=>{GK.ready=true}).catch(e=>console.warn('keeper clips not loaded',e));
}
function gkAt(c,arr,t){const T=c.T;if(t<=T[0])return arr[0];for(let i=1;i<T.length;i++)if(T[i]>=t){const u=(t-T[i-1])/(T[i]-T[i-1]);return arr[i-1]+(arr[i]-arr[i-1])*u}return arr[arr.length-1]}
function gkScale(){return Math.abs(keeper.root.scale.y)}
function gkStop(){if(!keeper)return;if(GK.act){GK.act.stop();GK.act=null}for(const x of GXA)x.stop();K.gx=null;GK.cur=null;keeper.root.scale.x=Math.abs(keeper.root.scale.x||1);if(keeper.act!==keeper.actions.idle){keeper.act=null;play(keeper,'idle',.01)}}
function gkPlay(name,tx,ty,real,mirror){
  const c=GK.clips[name];if(!c)return false;
  const f=gkScale(),mx=mirror?-1:1,a=keeper.mixer.clipAction(c.clip);
  a.reset();a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;a.time=c.s0;a.timeScale=Math.max(0.6,(c.tc-c.s0)/Math.max(real,0.25));
  a.setEffectiveWeight(1).fadeIn(0.06).play();if(keeper.act&&keeper.act!==a)keeper.act.fadeOut(0.06);keeper.act=a;
  pose(keeper,null,0,40);keeper.w=0;
  if(mirror)keeper.root.scale.x=-Math.abs(keeper.root.scale.x);
  const nat=(gkAt(c,c.X,c.tc)-c.X[0])*f*mx, reachX=c.side===0?0:Math.sign(tx||mx)*0.7;
  const want=c.side===0?tx:tx-reachX;
  const lift=c.side===0?clamp(ty-2.0,0,0.35):clamp(ty-1.05,0,0.85);
  keeper.root.position.y=0;GK.act=a;GK.cur={c,f,mx,x0:keeper.root.position.x,y0:0,off:want-nat-keeper.root.position.x,lift};
  K.mode='clip';return true;
}
function gkTick(){
  const g=GK.cur;if(!g||K.mode!=='clip')return;const a=GK.act,c=g.c,t=a.time;
  const ramp=easeIO(clamp((t-c.s0)/(c.tc-c.s0),0,1)),bell=Math.max(0,1-Math.abs(t-c.tc)/(c.tc-c.s0+0.15));
  const tt=t<=c.tc?t:c.tc+(t-c.tc)*0.35;
  keeper.root.position.x=g.x0+(gkAt(c,c.X,tt)-c.X[0])*g.f*g.mx+g.off*ramp;
  keeper.root.position.y=g.y0+g.lift*bell;
  if(t>=c.clip.duration-0.02||!a.isRunning()){
    K.mode='idle2';a.fadeOut(0.35);keeper.act=null;play(keeper,'idle',0.35);keeper.root.position.y=g.y0;
    const p=K.pending;K.pending=null;GK.cur=null;
    setTimeout(()=>{keeper.root.scale.x=Math.abs(keeper.root.scale.x)},350);
    if(p==='roar')keeperSave();else if(p==='sulk'&&!gxSulk()){K.mode='idle2';pose(keeper,POSE.head,1,8)}
  }
}
function gkGo(k,sh,out,dur){
  let tx=k.x,ty=k.y;
  if(out.save&&!out.goal){tx=sh.T.x;ty=sh.T.y}
  if(out.goal&&!isCentral(k)&&Math.sign(sh.T.x)===Math.sign(k.x)){const p=SolRules.goalDiveTarget(k,sh.T);tx=p.x;ty=p.y}   // right way but a goal: dive where the ball visibly beats him, never through his body
  const real=Math.max(dur,0.3);
  if(isCentral(k)){
    if(out.save==='stand'&&ty<1.1){pose(keeper,POSE.stand,1,10);K.mode='stand';return}
    gkPlay('catch',clamp(tx,-1.2,1.2),ty,real,false);return;
  }
  if(ty<0.75)return void gkPlay('block',tx,ty,real*0.85,tx<0);
  gkPlay(tx>=0?'dive0':'dive1',tx,ty,real,false);
}
function keeperGo(k,sh,out,dur){
  if(GK.ready)return gkGo(k,sh,out,dur);
  if(isCentral(k)){
    if(out.save==='stand'){pose(keeper,POSE.stand,1,10);K.mode='stand'}
    else{pose(keeper,out.save==='tipM'||k.y>1.7?POSE.dive:POSE.hop,1,14);K.mode='hop';K.t=0;K.dur=0.55}
    return;
  }
  let tx=k.x,ty=k.y;
  if(out.save&&!out.goal){tx=sh.T.x;ty=sh.T.y}
  if(out.goal&&!isCentral(k)&&Math.sign(sh.T.x)===Math.sign(k.x)){const p=SolRules.goalDiveTarget(k,sh.T);tx=p.x;ty=p.y}   // right way but a goal: dive where the ball visibly beats him, never through his body
  const to=diveTo(tx,ty);
  Object.assign(K,{mode:'dive',t:0,dur:Math.max(dur,.35),s:to.s,from:{x:keeper.root.position.x,y:-0.11,r:0},to});
  pose(keeper,POSE.dive,1,11);
}
/* messages told from your side when playing the computer */
const pick1=a=>a[(Math.random()*a.length)|0];
function voice(out,sh){
  if(S.mode!=='cpu'&&S.mode!=='online')return out;
  const you=S.mode==='online'?S.turn===S.online.me:S.turn===0,miss=['miss','post','over'].includes(sh.q),save=out.save&&!out.goal;
  if(you){
    if(out.goal)return{...out,s:pick1(sh.q==='panenka'?['Ice cold. What a chip.','Nerves of steel.','Pure aura.','+1000 aura.']:sh.q==='bins'?['Picked out the top corner.','Unstoppable.','Top bins. +1000 aura.','That one had aura.']:['Picked your spot.','Keeper had no chance.','Calm and clinical.','The aura is real.'])};
    if(save)return{...out,t:'Saved',s:pick1(['So close. You\'ll get the next one.','Great effort. Keep shooting.','Shake it off, next one\'s yours.'])};
    if(miss)return{...out,s:pick1(sh.q==='post'?['Inches away. Unlucky!','The post saved them.']:['Just off. You\'ve got this.','So close. Line it up again.'])};
  }else{
    if(out.goal)return{...out,t:'They scored',s:out.finger?pick1(['Fingertips! You almost had it.','So close to a great save.']):pick1(['Almost had it. Stop the next one.','Good effort. Read the next one.','Shake it off, you\'ll get the next one.'])};
    if(save)return{...out,t:'What a save!',s:pick1(['You read it perfectly.','Big hands!','Wall in goal.','You guessed right!','Aura in goal.','That save had aura.'])};
    if(miss)return{...out,t:'They missed!',s:pick1(['Pressure got to them.','Stay big, keep it up.','Your presence did that.','Your aura got to them.'])};
  }
  return out;
}
function result(out){
  if(S.attract)return;
  if(!S.replayOn&&window.Locker&&(S.mode==='cpu'||S.mode==='pvp'?S.turn===0:S.mode==='online'?S.turn===S.online.me:false))Locker.kick(out.goal);   // your own penalty: counts toward balls
  out=voice(out,S.shot);
  S.k[S.turn].push(out.goal);
  const good=S.mode==='pvp'?out.goal:(S.mode==='online'?S.turn===S.online.me:S.turn===0)===out.goal;
  banner(out.t,out.s,good);render();
  if(CROWD)CROWD.react(Crowd.shooterTeam(S.mode,S.turn,WD.pvp),out.goal);
  if(out.goal)SFX.roar();else if(out.save)SFX.cheer();else SFX.ooh();
  S.hushed=false;if(out.goal&&good&&!S.replayOn){SFX.horn();if(S.mode!=='online'&&winner()>=0)SFX.boom()}   // your goal: the horn; the one that wins it: a boom
  try{navigator.vibrate&&navigator.vibrate(out.goal?[40,40,90]:70)}catch(e){}
}
function next(){if(S.attract){ATT.i++;return attractKick()}if(S.replayOn){S.replayOn=false;S.srvGoal=null;return window.OnlinePlay.afterReplay()}if(S.mode==='online')return window.OnlinePlay.next();const w=winner();if(w>=0)return end(w);S.turn=1-S.turn;startKick()}
/* record vs the computer, kept on this device */
function loadRec(){try{return JSON.parse(localStorage.getItem('solShootRec'))||{w:0,l:0,streak:0,best:0}}catch(e){return{w:0,l:0,streak:0,best:0}}}
function saveRec(r){try{localStorage.setItem('solShootRec',JSON.stringify(r))}catch(e){}}
function recText(r){const st=r.streak>0?`W${r.streak}`:r.streak<0?`L${-r.streak}`:'0';return{tally:`${r.w}W – ${r.l}L`,streak:st,best:r.best?`W${r.best}`:'0'}}
function showRec(){const r=recText(loadRec());for(const p of ['mr','er']){$(p+'T').textContent=r.tally;$(p+'S').textContent=r.streak;$(p+'B').textContent=r.best}}
showRec();
/* confetti in the winner's colour */
const cfC=document.getElementById('confetti'),cfX=cfC.getContext('2d');let cf=[],cfOn=false;
function confetti(team){
  const base=team?['#E5DA1A','#f2ea6a','#c9bf10','#fff6a8']:['#2f7bff','#6da3ff','#1c5fd9','#a9c8ff'];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,W=innerWidth,dpr=Math.min(devicePixelRatio||1,2);
  cfC.width=W*dpr;cfC.height=innerHeight*dpr;cfX.setTransform(dpr,0,0,dpr,0,0);
  cf=[];const n=reduce?40:170;
  for(let i=0;i<n;i++)cf.push({x:Math.random()*W,y:-20-Math.random()*innerHeight*1.2,w:6+Math.random()*7,h:9+Math.random()*9,c:i%9===0?'#ffffff':base[(Math.random()*base.length)|0],
    vy:reduce?60:120+Math.random()*160,sway:20+Math.random()*40,ph:Math.random()*6.3,rot:Math.random()*6.3,vr:(Math.random()-.5)*8});
  if(!cfOn){cfOn=true;let last=performance.now();const t0=last;
    const step=now=>{const dt=Math.min((now-last)/1000,0.05);last=now;const H=innerHeight;cfX.clearRect(0,0,cfC.width,cfC.height);let alive=0;
      for(const p of cf){p.y+=p.vy*dt;p.ph+=dt*3;p.rot+=p.vr*dt;if(p.y>H+30){if(now-t0<3500)p.y=-20;else continue}alive++;
        cfX.save();cfX.translate(p.x+Math.sin(p.ph)*p.sway,p.y);cfX.rotate(p.rot);cfX.scale(1,Math.abs(Math.cos(p.ph*1.3))*0.8+0.2);cfX.fillStyle=p.c;cfX.fillRect(-p.w/2,-p.h/2,p.w,p.h);cfX.restore()}
      if(alive&&$('end').classList.contains('on'))requestAnimationFrame(step);else{cfOn=false;cfX.clearRect(0,0,cfC.width,cfC.height)}};
    requestAnimationFrame(step)}
}
function end(w){
  S.phase='over';render();
  if(S.mode==='pvp'||w===0)setTimeout(()=>confetti(w),150);
  $('erBox').style.display=S.mode==='cpu'?'':'none';$('newBest').textContent='';
  if(S.mode==='cpu'){const r=loadRec();if(w===0){r.w++;r.streak=r.streak>0?r.streak+1:1;if(r.streak>r.best){r.best=r.streak;if(r.best>1)$('newBest').textContent='New best win streak!'}}else{r.l++;r.streak=r.streak<0?r.streak-1:-1}saveRec(r);showRec()}
  $('enT').innerHTML=S.mode==='cpu'?(w===0?'You win!':'CPU wins'):pc(`${S.names[w]} wins!`);
  $('enS').textContent=`${goals(0)} – ${goals(1)}`;
  $('enP').textContent=S.k[0].length>5?'Decided in sudden death.':(S.k[0].length<5||S.k[1].length<5)?'Over before the last kicks.':'Decided over five kicks.';
  $('end').classList.add('on');
}
/* ---------- Target Practice: 30 seconds, hit the moving target ---------- */
const TP0=V3(-0.55,0,12.1),TR=0.55;
const TP={time:30,score:0,streak:0,hits:0,shots:0,t:0,best:0,running:false};
const COACHES=[{id:'giancarlo',name:'Giancarlo',img:'target-face.png',key:'solShootTP30'},{id:'ethan',name:'Ethan',img:'target-ethan.png',key:'solShootTP30_ethan'},{id:'colin',name:'Colin',img:'target-colin.png',key:'solShootTP30_colin'}];
TP.coach=COACHES[0];
function coachBest(c){try{return +localStorage.getItem(c.key)||0}catch(e){return 0}}
TP.best=coachBest(TP.coach);
const tgtC=document.createElement('canvas');tgtC.width=tgtC.height=512;
const tgtTex=new THREE.CanvasTexture(tgtC);tgtTex.encoding=THREE.sRGBEncoding;
let tgtImg=null;
function drawTarget(){
  const g=tgtC.getContext('2d');g.clearRect(0,0,512,512);if(!tgtImg)return;
  const sc=Math.min(500/tgtImg.width,500/tgtImg.height),w=tgtImg.width*sc,h=tgtImg.height*sc,x=256-w/2,y=256-h/2;
  g.save();g.shadowColor='#E5DA1A';g.shadowBlur=26;for(let i=0;i<3;i++)g.drawImage(tgtImg,x,y,w,h);g.restore();
  g.drawImage(tgtImg,x,y,w,h);tgtTex.needsUpdate=true;
}
function setTargetImage(src){const im=new Image();im.onload=()=>{tgtImg=im;drawTarget()};im.src=src}
setTargetImage(TP.coach.img);
const tgt=new THREE.Mesh(new THREE.CircleGeometry(TR,48),new THREE.MeshBasicMaterial({map:tgtTex,transparent:true}));
tgt.position.set(0,1.2,-0.15);tgt.visible=false;scene.add(tgt);
let tgtWob=0;
function tgtTick(dt){
  if(!tgt.visible)return;if(TP.running&&TP.shots>0&&!S.paused&&!TP.flying)TP.t+=dt*(1+Math.min(TP.score,30)*0.035);
  const t=TP.t;tgt.position.x=Math.sin(t*0.9)*2.6+Math.sin(t*2.1)*0.35;tgt.position.y=1.2+Math.sin(t*1.3+1)*0.75;
  tgtWob=Math.max(0,tgtWob-dt*2.5);tgt.rotation.y=Math.sin(tgtWob*20)*tgtWob*0.9;tgt.scale.setScalar(1+tgtWob*0.25);
  if(TP.running&&!S.paused){TP.time-=dt;if(TP.time<=0){TP.time=0;TP.running=false;if(S.phase!=='play')tpEnd();else TP.endAfter=true}tpHud()}
}
function tpHud(){$('tpT').textContent=Math.ceil(TP.time);$('tpS').textContent=TP.score;$('tpB').textContent=Math.max(TP.best,TP.score);$('tpT').classList.toggle('low',TP.time<=10)}
function tpPop(text,good){const p=$('tpPop');p.textContent=text;p.className='tpop on'+(good?' good':'');clearTimeout(tpPop.h);tpPop.h=setTimeout(()=>p.className='tpop',700)}
function tpKick(sh){
  S.phase='play';hint('');const st=sh.q==='panenka'?'C':(sh.q==='normal'&&sh.band==='low')?'S':'P';
  const FLY=sh.q==='panenka'?0.8:0.45;tl.t=0;tl.on=true;tl.run=-1;
  tl.ev=[[0,()=>{if(SK.ready&&SK.useKick)kickStart(SK.TC-0.18,0);else pose(shooter,POSE['back'+st],1,22)}],[0.12,()=>{if(!(SK.ready&&SK.useKick))pose(shooter,POSE['strike'+st],1,36)}],
    [0.18,()=>{SFX.kick(st);launch(sh,FLY)}],[0.32,()=>{if(!(SK.ready&&SK.useKick))pose(shooter,POSE['follow'+st],1,14)}],
    [0.18+FLY,()=>tpArrive(sh)],[0.18+FLY+0.15,()=>pose(shooter,null,0,6)],
    [0.18+FLY+0.55,()=>{tl.on=false;if(TP.endAfter||TP.time<=0){TP.endAfter=false;tpEnd()}else startKick()}]];
  tl.ev.sort((a,b)=>a[0]-b[0]);if(!TP.running&&TP.time>0)TP.running=true;
}
function tpArrive(sh){
  TP.shots++;const T=B.p1,L=tgt.position,d=Math.hypot(T.x-L.x,T.y-L.y),dir=B.p1.clone().sub(B.c).normalize();
  const valid=!['miss','over'].includes(sh.q);
  setTimeout(()=>{TP.flying=false},250);
  if(valid&&d<TR+0.08){const bull=d<TR*0.35;TP.streak++;TP.hits++;let pts=bull?2:1;if(TP.streak>=3)pts+=1;TP.score+=pts;
    tpPop(`+${pts}${bull?' Bullseye!':TP.streak>=3?' On fire!':''}`,true);tgtWob=1;SFX.slap();SFX.cheer();if(CROWD&&!S.attract)CROWD.cheer();
    ball.position.set(tgt.position.x+(T.x-L.x)*.5,tgt.position.y+(T.y-L.y)*.5,tgt.position.z+0.1);B.mode='phys';B.vel.set((T.x-L.x)*3,1.8,4.5);B.contain=false;try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}}
  else{TP.streak=0;tpPop(sh.q==='post'?'Post!':'Miss',false);B.mode='phys';
    if(sh.q==='post'){B.vel.set(-Math.sign(T.x)*2,0.6,5.5);SFX.post()}else if(valid){B.vel.copy(dir).multiplyScalar(13);B.inGoal=true}else B.vel.copy(dir).multiplyScalar(16)}
  tpHud();
}
function tpEnd(){
  if(S.online&&!S.online.solo){S.phase='over';SFX.roar();return window.OnlinePlay.finish({hits:TP.hits,shots:TP.shots,score:TP.score})}
  if(S.online&&S.online.solo)window.OnlineRound.finish({hits:TP.hits,shots:TP.shots,score:TP.score});
  S.phase='over';const newBest=TP.score>TP.best;if(newBest){TP.best=TP.score;try{localStorage.setItem(TP.coach.key,TP.score)}catch(e){}}
  $('erBox').style.display='none';$('newBest').textContent=newBest&&TP.score>0?'New high score!':'';
  $('enT').textContent=`Coach ${TP.coach.name}`;$('enS').textContent=TP.score;
  $('enP').textContent=`${TP.hits} hits from ${TP.shots} shots · Best vs Coach ${TP.coach.name}: ${TP.best}`;
  $('end').classList.add('on');if(newBest&&TP.score>0)setTimeout(()=>confetti(0),150);SFX.roar();tpMenuBest();
}
function tpMenuBest(){const m=Math.max(...COACHES.map(coachBest));$('tpSub').textContent=m?`Best ${m}`:'30 seconds';
  for(const c of COACHES){const e=document.querySelector(`[data-coach="${c.id}"] .cb`);if(e){const b=coachBest(c);e.textContent=b?`Best ${b}`:'No score yet'}}}
function tpStart(){for(let i=0;i<50;i++){const t=S.rand()*60,x=Math.sin(t*0.9)*2.6+Math.sin(t*2.1)*0.35;if(Math.abs(x)>1.3&&Math.abs(x)<2.9)return t}return 1.4}
function tpBegin(){Object.assign(TP,{time:30,score:0,streak:0,hits:0,shots:0,t:tpStart(),running:false,endAfter:false,flying:false});S.turn=0;S.k=[[],[]];document.body.classList.add("tpm");startKick()}
/* ---------- Woodwork Challenge: left post, crossbar, right post ---------- */
const WDT=8,ORDER=['L','B','R'],PARTNAME={L:'the left post',B:'the crossbar',R:'the right post'};
const WD={wind:0,pvp:false,prog:[0,0],shots:[0,0],lives:[3,3],sd:false,sdHit:[null,null],best:0,flash:{},shake:{},clock:5,clockOn:false,lastTick:6};
try{WD.best=+localStorage.getItem('solShootWood')||0}catch(e){}
const POSTX=GW+PR,BARY=GH+PR,TOL=0.24,WINDK=POSTX/8,WINDKV=0.25;
function newWind(){const r=S.rand();WD.wind=r<0.15?0:(S.rand()<.5?-1:1)*(r<0.5?1:r<0.8?2:3);WD.windV=wdNext(S.turn)==='B'}
function wdWindUI(){const w=WD.wind,a=Math.abs(w),el=$('windTag');$('wdWindV').textContent=a?a:'Calm';el.classList.toggle('calm',!a);
  const sv=$('wdWindA');sv.style.display=a?'':'none';sv.style.width=(30+a*14)+'px';sv.style.transform=WD.windV?`rotate(${w<0?90:-90}deg)`:`scaleX(${w<0?-1:1})`;el.classList.toggle('vert',!!WD.windV);{const L=30+a*14,m=WD.windV?(L-20)/2:0;sv.style.margin=WD.windV?`${m+6}px ${-m}px ${m}px`:'';}el.style.setProperty('--wx',WD.windV?0:(w<0?-1:1));el.style.setProperty('--wy',WD.windV?(w<0?1:-1):0);el.style.setProperty('--wk',a?(1.4-a*0.25):1.4)}
const wdNext=t=>WD.sd?'B':ORDER[Math.min(WD.prog[t],2)];
function wdHit(x,y){
  const hitL=Math.abs(x+POSTX)<TOL&&y<BARY+TOL,hitR=Math.abs(x-POSTX)<TOL&&y<BARY+TOL,hitB=Math.abs(y-BARY)<TOL&&Math.abs(x)<POSTX+TOL;
  return{L:hitL,R:hitR,B:hitB,any:hitL||hitR||hitB};
}
let wdGlowPart=null;
function wdGlow(part){wdGlowPart=part;for(const k in FRAME){FRAME[k].material.color.setHex(0xffffff);FRAME[k].material.emissive&&FRAME[k].material.emissive.setHex(0)}}
const MARKS=new THREE.Group();MARKS.visible=false;scene.add(MARKS);
{const mm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85}),gm=new THREE.MeshBasicMaterial({color:0xE5DA1A});
 {const strip=new THREE.Mesh(new THREE.PlaneGeometry(22*WINDK+0.4,0.46),new THREE.MeshBasicMaterial({color:0x09202D,transparent:true,opacity:.9}));strip.position.set(0,BARY+0.3,0.005);MARKS.add(strip)}
 for(let k=-11;k<=11;k++){const post=Math.abs(k)===8,x=k*WINDK;
  const up=new THREE.Mesh(new THREE.PlaneGeometry(post?0.12:0.08,post?0.38:0.28),post?gm:mm);up.position.set(x,BARY+0.3,0.02);MARKS.add(up);
  const gd=new THREE.Mesh(new THREE.PlaneGeometry(post?0.12:0.09,post?0.8:0.6),post?gm:mm);gd.rotation.x=-Math.PI/2;gd.position.set(x,0.008,0.45);MARKS.add(gd)}}
const MARKSV=new THREE.Group();MARKSV.visible=false;scene.add(MARKSV);
{const mm=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85}),gm=new THREE.MeshBasicMaterial({color:0xE5DA1A});
 for(const sx of [-1,1]){const cx=sx*(POSTX+0.55);
  const strip=new THREE.Mesh(new THREE.PlaneGeometry(0.46,8*WINDKV+0.4),new THREE.MeshBasicMaterial({color:0x09202D,transparent:true,opacity:.9}));strip.position.set(cx,BARY,0.005);MARKSV.add(strip);
  for(let k=-4;k<=4;k++){const bar=k===0;const m=new THREE.Mesh(new THREE.PlaneGeometry(bar?0.38:0.28,bar?0.12:0.08),bar?gm:mm);m.position.set(cx,BARY+k*WINDKV,0.02);MARKSV.add(m)}}}
function wdTick(dt){
  {const on=S.mode==='wood'&&['aimDir','aimPow','wait','play'].includes(S.phase);MARKS.visible=S.mode==='wood'&&S.phase!=='menu'&&!WD.windV;MARKSV.visible=S.mode==='wood'&&S.phase!=='menu'&&!!WD.windV;const tg=$('windTag');tg.classList.toggle('on',on);
   if(on){const p=proj(V3(0,BARY+1.15,0));tg.style.left=p[0]+'px';tg.style.top=p[1]+'px'}}
  const now=performance.now()/1000;
  const ms=performance.now(),real=Math.min(0.5,(ms-(WD.lastMs||ms))/1000);WD.lastMs=ms;
  if(WD.clockOn&&S.mode==='wood'&&!S.paused&&(S.phase==='aimDir'||S.phase==='aimPow')){
    WD.clock-=real;const c=Math.max(0,Math.ceil(WD.clock));wdRing(WD.clock);
    if(c<WD.lastTick&&c<=3&&c>0)SFX.click();WD.lastTick=c;
    if(WD.clock<=0){WD.clockOn=false;WD.timedOut=true;
      if(S.phase==='aimDir'){$('pow').classList.remove('on');S.phase='wait';hint('');wdKick(S.x,tyOf(Math.random()))}else tapAim()}
  }
  for(const k in FRAME){const m=FRAME[k],mat=m.material;
    const fl=WD.flash[k]||0,sh=WD.shake[k]||0;
    m.scale.set(wdGlowPart===k?1.8:1,1,wdGlowPart===k?1.8:1);
    if(wdGlowPart===k){const col=S.mode==='wood'&&WD.pvp?Looks.TEAMHEX[S.turn]:0xE5DA1A,pulse=.5+.5*Math.sin(now*6);mat.color.setHex(col);mat.emissive.setHex(col);mat.emissiveIntensity=.35+.65*pulse}
    else if(fl>0){mat.color.setHex(0xE5DA1A);mat.emissive.setHex(0xE5DA1A);mat.emissiveIntensity=fl}
    else{mat.color.setHex(0xffffff);mat.emissive.setHex(0)}
    WD.flash[k]=Math.max(0,fl-dt*1.5);
    if(sh>0){const o=Math.sin(now*70)*sh*0.03;m.position.copy(m.userData.p0);if(k==='B')m.position.y+=o;else m.position.x+=o;WD.shake[k]=Math.max(0,sh-dt*2.5)}else m.position.copy(m.userData.p0);
  }
}
function wdHud(){
  wdGlow(wdNext(S.turn));wdLives();if(!WD.clockOn)wdRing(WDT);
  const rows=WD.pvp?[0,1]:[0];
  $('wdRows').innerHTML=rows.map(t=>{const col=t?'#E5DA1A':'#2f7bff';
    const pills=ORDER.map((p,i)=>`<span class="wp ${WD.prog[t]>i?'done':''} ${!WD.sd&&WD.prog[t]===i&&S.turn===t?'now':''}" style="--c:${col}">${p==='B'?'Bar':p==='L'?'Left':'Right'}</span>`).join('');
    const hearts=[0,1,2].map(i=>`<svg class="hrt ${i<WD.lives[t]?'':'gone'}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.1 1.8-1.9 3.3-3.1 5.4-3.1 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z" fill="${col}"/></svg>`).join('');
    return `<div class="wr ${S.turn===t?'cur':''}"><b style="color:${col}">${esc(S.names[t])}</b><div class="wps">${pills}</div><span class="ws">${WD.shots[t]} <small>shots</small></span></div>`}).join('')+
    (WD.pvp?(WD.sd?'<div class="wm"><b>Sudden death</b> · crossbar</div>':''):`<div class="wm">Best: ${WD.best?WD.best+' shots':'none yet'}</div>`);
}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function wdLives(){
  const t=S.turn,col=t?'#E5DA1A':'#2f7bff';
  $('wdLives').innerHTML=[0,1,2].map(i=>`<svg class="hrt ${i<WD.lives[t]?'':'gone'}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.1 0 3.6 1.2 5.4 3.1 1.8-1.9 3.3-3.1 5.4-3.1 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z" fill="${col}"/></svg>`).join('');
  $('wdLivesL').innerHTML=pc(`${WD.pvp?S.names[t]+' · ':''}${WD.lives[t]} ${WD.lives[t]===1?'life':'lives'} left`);
  $('wdLivesL').style.color=col;
}
function wdRing(v){const r=$('wdRing'),n=$('wdClk'),C=163.36,f=Math.max(0,Math.min(1,v/WDT));r.style.strokeDashoffset=C*(1-f);const low=v<=3;r.style.stroke=low?'#FF6B5B':'#7ECAC9';n.textContent=Math.max(0,Math.ceil(v));n.classList.toggle('low',low);$('wdClockSec').classList.toggle('low',low)}
function wdMenuBest(){$('wdSub').textContent=WD.best?`Best ${WD.best} shots`:'3 lives · wind'}
function wdBegin(){Object.assign(WD,{prog:[0,0],shots:[0,0],lives:[3,3],sd:false,sdHit:[null,null],clockOn:false});S.turn=0;S.k=[[],[]];startKick()}
function wdKick(ax,ay){
  const x=WD.windV?ax:ax+WD.wind*WINDK,y=WD.windV?ay+WD.wind*WINDKV:ay;
  WD.clockOn=false;S.phase='play';const t=S.turn,target=wdNext(t),h=wdHit(x,y);WD.shots[t]++;
  const T=V3(x,y,0);
  if(h.any){if(h.L&&!h.B)T.x=-POSTX;else if(h.R&&!h.B)T.x=POSTX;else if(h.B&&!h.L&&!h.R)T.y=BARY;else{T.x=Math.sign(x)*POSTX;T.y=BARY}}
  const sh={d:x<0?'L':'R',q:'normal',band:y<0.9?'low':y<1.7?'mid':'high',T},st=y<0.9?'S':'P',FLY=0.55;
  S.shot=sh;tl.t=0;tl.on=true;tl.run=-1;
  tl.ev=[[0,()=>{if(SK.ready&&SK.useKick)kickStart(SK.TC-0.18,0);else pose(shooter,POSE['back'+st],1,22)}],[0.12,()=>{if(!(SK.ready&&SK.useKick))pose(shooter,POSE['strike'+st],1,36)}],
    [0.18,()=>{SFX.kick(st);launch(sh,FLY);B.c.x=(SPOT.x+ax)/2;if(WD.windV)B.c.y=Math.max(SPOT.y,ay)*.62+0.35}],[0.32,()=>{if(!(SK.ready&&SK.useKick))pose(shooter,POSE['follow'+st],1,14)}],
    [0.18+FLY,()=>wdArrive(sh,h,target,x,y)],[0.18+FLY+0.3,()=>pose(shooter,null,0,6)],
    [0.18+FLY+1.7,()=>{tl.on=false;wdAfter()}]];
  tl.ev.sort((a,b)=>a[0]-b[0]);
}
function wdArrive(sh,h,target,x,y){
  const t=S.turn,T=sh.T,dir=B.p1.clone().sub(B.c).normalize();B.mode='phys';
  let ok=false,title,sub;
  if(h.any){
    SFX.post();const part=h[target]?target:(h.B?'B':h.L?'L':'R');WD.shake[part]=1;
    if(part==='B'){B.vel.set(x*0.15,y<BARY?-1.5:3,y<BARY?6:-3)}else B.vel.set(-Math.sign(T.x)*2.5,1,6);
    if(h[target]){ok=true;if(CROWD&&!S.attract)CROWD.cheer();WD.flash[target]=1.2;title=target==='B'?'Crossbar!':'Post!';sub=WD.sd?'Clutch.':target==='R'?'Circuit complete!':`Next: ${PARTNAME[ORDER[WD.prog[t]+1]]}.`}
    else{title='Wrong one!';sub=`You need ${PARTNAME[target]}.`}
  }else{
    const inFrame=Math.abs(x)<POSTX&&y<BARY;
    if(inFrame){B.vel.copy(dir).multiplyScalar(13);B.inGoal=true;title='In the net';sub='Pretty, but it doesn\'t count here.'}
    else{B.vel.copy(dir).multiplyScalar(16);title=y>BARY?'Over':'Wide';sub=`Aim for ${PARTNAME[target]}.`}
  }
  const lost=!h.any&&!WD.sd;if(lost){WD.lives[t]--;sub=(WD.timedOut?'Shot clock ran out. ':'')+(WD.lives[t]>0?`Life lost. ${WD.lives[t]} left.`:'Out of lives!')}else if(WD.timedOut)sub='Shot clock ran out. '+sub;WD.timedOut=false;
  if(WD.sd)WD.sdHit[t]=ok;else if(ok)WD.prog[t]++;
  banner(title,sub,ok);if(ok){SFX.cheer();try{navigator.vibrate&&navigator.vibrate([30,30,60])}catch(e){}}else SFX.ooh();
  wdGlow(null);wdHud();wdGlow(null);
}
function wdAfter(){
  const t=S.turn;
  if(!WD.pvp){if(WD.prog[0]>=3)return wdEnd(0);if(WD.lives[0]<=0)return wdOut();return startKick()}
  if(!WD.sd&&WD.lives[t]<=0)return wdEnd(1-t,true);
  const second=t===1;
  if(WD.sd){if(second){if(WD.sdHit[0]!==WD.sdHit[1])return wdEnd(WD.sdHit[0]?0:1);WD.sdHit=[null,null]}}
  else if(second){const d0=WD.prog[0]>=3,d1=WD.prog[1]>=3;
    if(d0&&d1){WD.sd=true;WD.sdHit=[null,null]}else if(d0)return wdEnd(0);else if(d1)return wdEnd(1)}
  S.turn=1-t;startKick();
}
function wdOut(){
  if(S.online&&!S.online.solo){S.phase='over';wdGlow(null);hint('');SFX.ooh();return window.OnlinePlay.finish({finished:false,prog:WD.prog[0],shots:WD.shots[0]})}
  if(S.online&&S.online.solo)window.OnlineRound.finish({finished:false,prog:WD.prog[0],shots:WD.shots[0]});
  S.phase='over';wdGlow(null);hint('');$('erBox').style.display='none';$('newBest').textContent='';
  const got=WD.prog[0];$('enT').textContent='Out of lives';$('enS').textContent=`${got} of 3`;
  $('enP').textContent=got===0?'Didn\'t get off the mark. Run it back.':`Made it past ${['','the left post','the crossbar'][got]}. ${WD.best?'Best '+WD.best+' shots':'No finished run yet'}.`;
  SFX.ooh();$('end').classList.add('on');
}
function wdEnd(w,knock){
  if(S.online&&!S.online.solo){S.phase='over';wdGlow(null);hint('');SFX.roar();return window.OnlinePlay.finish({finished:true,prog:3,shots:WD.shots[0]})}
  if(S.online&&S.online.solo&&!WD.pvp)window.OnlineRound.finish({finished:true,prog:3,shots:WD.shots[0]});
  S.phase='over';wdGlow(null);hint('');$('erBox').style.display='none';$('newBest').textContent='';
  if(!WD.pvp){const n=WD.shots[0],nb=!WD.best||n<WD.best;if(nb){WD.best=n;try{localStorage.setItem('solShootWood',n)}catch(e){}$('newBest').textContent='New best!'}
    $('enT').textContent='Circuit complete!';$('enS').textContent=`${n} shots`;$('enP').textContent=`Left post, crossbar, right post · Best ${WD.best}`;if(nb)setTimeout(()=>confetti(0),150)}
  else{$('enT').innerHTML=pc(`${S.names[w]} wins!`);$('enS').textContent=`${WD.shots[w]} shots`;$('enP').innerHTML=knock?pc(`${S.names[1-w]} ran out of lives.`):WD.sd?'Won it in sudden death.':'First around the woodwork.';setTimeout(()=>confetti(w),150)}
  SFX.roar();$('end').classList.add('on');wdMenuBest();
}
/* ---------- home screen highlight reel ---------- */
const REEL=[
  {sh:()=>({d:'R',q:'bins',band:'high',T:V3(3.2,2.05,0)}),k:{x:2.15,y:1.6},cam:0,fix:1},
  {kind:'wood'},
  {sh:()=>({d:'L',q:'normal',band:'mid',T:V3(-2.3,1.2,0)}),k:{x:-2.2,y:1.2},cam:1,fix:1},
  {kind:'tgt'},
  {sh:()=>({d:'L',q:'post',band:'mid',T:V3(-(GW+PR),1.4,0)}),k:{x:1.8,y:0.8},cam:0,fix:1},
  {sh:()=>({d:'R',q:'normal',band:'low',T:V3(2.6,0.55,0)}),k:{x:2.5,y:0.6},cam:1,fix:1}];
const ATT={i:0,cams:[
  {pos:V3(0.7,2.1,12.6),look:V3(0,-2.2,0),dolly:V3(0,0,-0.9)},
  {pos:V3(-1.9,1.6,7.4),look:V3(0.6,-0.8,-1),dolly:V3(0.6,0,-0.4)},
  {pos:V3(6.6,3.0,4.9),look:V3(-0.6,-1.0,-0.4),dolly:V3(-0.3,0,-0.6)},
  /* 3: behind the taker, ball and keeper in one shot */
  {pos:V3(1.55,5.2,18.0),look:V3(0,-4.2,6.8),dolly:V3(-0.2,-0.2,-0.9)},
  /* 4: close on the strike */
  {pos:V3(2.4,1.0,13.4),look:V3(-0.3,-0.2,10.4),dolly:V3(0.3,0,-0.3)},
  /* 5: the goal as the ball arrives */
  {pos:V3(0.5,3.0,14.6),look:V3(0,-3.4,0),dolly:V3(0,-0.2,-1.6)}],t:0,c:0,cuts:[[0,0]],
  style:(new URLSearchParams(location.search).get('reel')||'b')};
function attractStart(){S.attract=true;S.mode='cpu';S.hist=[];S.hhist=[];document.body.classList.add('attract');SFX.setQuiet&&SFX.setQuiet(true);attractKick()}
function attractSpecial(r){
  keeper.root.visible=false;ATT.slow=false;ATT.cuts=[[0,5]];ATT.c=5;ATT.t=0;
  let sh;
  if(r.kind==='wood'){wdGlow('B');sh={d:'R',q:'normal',band:'high',T:V3(0.9,BARY,0)}}
  else{ATT.tpT=TP.t;TP.t=0.6;tgt.visible=true;tgtTick(0);sh={d:'R',q:'normal',band:'high',T:tgt.position.clone().setZ(0)}}
  S.shot=sh;const FLY=0.55;tl.t=0;tl.on=true;tl.run=-1;
  const st='P';tl.ev=[[0,()=>{if(SK.ready&&SK.useKick)kickStart(SK.TC-0.18,0);else pose(shooter,POSE['back'+st],1,22)}],[0.12,()=>{if(!(SK.ready&&SK.useKick))pose(shooter,POSE['strike'+st],1,36)}],[0.18,()=>launch(sh,FLY)],[0.32,()=>{if(!(SK.ready&&SK.useKick))pose(shooter,POSE.followP,1,14)}],
    [0.18+FLY,()=>{B.mode='phys';B.contain=false;
      if(r.kind==='wood'){WD.shake.B=1;WD.flash.B=1.2;B.vel.set(0.15,3,-3)}
      else{tgtWob=1;const L=tgt.position;ball.position.set(L.x,L.y,L.z+0.1);B.vel.set(0.4,1.8,4.5)}}],
    [0.18+FLY+0.3,()=>pose(shooter,null,0,6)],[0.18+FLY+1.9,()=>{tl.on=false;next()}]];
}
function attractKick(){if(!S.attract)return;const r=REEL[ATT.i%REEL.length];S.turn=ATT.i%2;wdGlow(null);if(ATT.tpT!=null){TP.t=ATT.tpT;ATT.tpT=null}resetScene();
  if(r.kind)return attractSpecial(r);ATT.slow=true;ATT.cuts=!r.fix?[[0,r.cam]]:ATT.style==='b'?[[0,4],[0.785,5]]:[[0,3]];ATT.c=ATT.cuts[0][1];ATT.t=0;S.shot=r.sh();playKick(r.k)}
function attractStop(){if(!S.attract)return;S.attract=false;wdGlow(null);for(const k in WD.flash)WD.flash[k]=0;for(const k in WD.shake)WD.shake[k]=0;tgt.visible=false;if(ATT.tpT!=null){TP.t=ATT.tpT;ATT.tpT=null}tl.on=false;document.body.classList.remove('attract');SFX.setQuiet&&SFX.setQuiet(false);CEL.on=false;SR.on=false}
let roundAsk=false;
function start(mode,online){
  if(!S.ready)return;
  /* solo Target/Woodwork go through the server when you have a player, so they count on the boards */
  if(online===undefined&&(mode==='target'||(mode==='wood'&&!WD.pvp))&&window.OnlineRound&&OnlineRound.enabled()){
    if(roundAsk)return;roundAsk=true;
    OnlineRound.begin(mode,mode==='target'&&TP.coach?TP.coach.id:null).then(o=>{roundAsk=false;start(mode,o||false)});return}
  attractStop();tipHide();
  S.online=online||null;S.rand=online&&online.seed!=null?SolRules.rng(online.seed):Math.random;$('pRestart').hidden=!!S.online&&!S.online.solo;
  S.mode=mode||S.mode;S.names=S.mode==='pvp'||(S.mode==='wood'&&WD.pvp)?['Player 1','Player 2']:['You','CPU'];if(online&&online.names)S.names=online.names;S.srvGoal=null;
  for(const id of ['menu','end','cov'])$(id).classList.remove('on');
  if(!S.online)countLocal();
  if(window.Locker)Locker.played(S.mode);
  begin();
}
/* games on one phone don't touch the server, so tell the stats page one was played: the mode, plus this phone's player key
   (if it has one) so that player counts as played today. Only totals are ever shown */
function countLocal(){const e=S.mode==='cpu'?'local_cpu':S.mode==='pvp'?'local_pvp':S.mode==='target'?'local_target':S.mode==='wood'?(WD.pvp?'local_wood2':'local_wood'):null;
  let off=false;try{off=localStorage.getItem('solShootNoStats')==='1'}catch(err){}   // the stats page's "don't count me" switch
  if(e&&!off&&!navigator.webdriver)try{const h={'content-type':'application/json'},k=window.Online&&Online.key&&Online.key();if(k)h['x-player-key']=k;
    fetch('/api/stats',{method:'POST',headers:h,body:JSON.stringify({e}),keepalive:true}).catch(()=>{})}catch(err){}}
function begin(){applyBall();document.body.classList.toggle('tpm',S.mode==='target');document.body.classList.toggle('wdm',S.mode==='wood');if(S.mode==='target')return tpBegin();if(S.mode==='wood')return wdBegin();S.k=S.online&&S.online.kicks?S.online.kicks.map(a=>a.slice()):[[],[]];S.turn=S.online&&S.online.turn!=null?S.online.turn:0;S.hist=[];S.hhist=[];
  if(S.online&&S.online.replay){const r=S.online.replay;S.online.replay=null;S.k[r.by].pop();return replayKick(r)}
  startKick()}
/* Head 2 Head penalties: watch your last shot against your friend's real dive before your turn */
function replayKick(r){S.replays++;S.replayOn=true;S.turn=r.by;resetScene();render();if(window.OnlinePlay&&OnlinePlay.replayStarted)OnlinePlay.replayStarted();
  S.shot=makeShot(r.x,r.p);S.srvGoal=r.goal;playKick(r.k)}
function skipReplay(){if(!S.replayOn)return;tl.on=false;next()}
/* ---------- how to play, one card per mode ---------- */
const IC={
 arrow:'<path d="M24 40 L24 12" stroke="#E5DA1A" stroke-width="4" stroke-linecap="round"/><path d="M14 20 L24 9 L34 20" fill="none" stroke="#E5DA1A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
 power:'<rect x="18" y="6" width="12" height="36" rx="6" fill="none" stroke="#ECE5DD" stroke-width="3"/><rect x="21" y="22" width="6" height="17" rx="3" fill="#E5DA1A"/>',
 dive:'<circle cx="14" cy="34" r="5" fill="#2f7bff"/><path d="M18 30 Q28 14 38 12" fill="none" stroke="#2f7bff" stroke-width="3" stroke-dasharray="2 5" stroke-linecap="round"/><circle cx="38" cy="12" r="5" fill="none" stroke="#2f7bff" stroke-width="3"/>',
 dots:'<circle cx="12" cy="24" r="5" fill="#7ECAC9"/><circle cx="24" cy="24" r="5" fill="#FF6B5B"/><circle cx="36" cy="24" r="5" fill="none" stroke="#E5DA1A" stroke-width="3"/>',
 wave:'<path d="M6 30 Q14 18 22 26 T38 22" fill="none" stroke="#E5DA1A" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="21" r="4" fill="#E5DA1A"/>',
 face:'<circle cx="24" cy="24" r="15" fill="none" stroke="#E5DA1A" stroke-width="3"/><circle cx="24" cy="24" r="6" fill="#E5DA1A"/>',
 plus:'<path d="M24 12v24M12 24h24" stroke="#7ECAC9" stroke-width="5" stroke-linecap="round"/>',
 clock:'<circle cx="24" cy="24" r="16" fill="none" stroke="rgba(236,229,221,.25)" stroke-width="5"/><path d="M24 8 A16 16 0 1 1 9.5 30" fill="none" stroke="#7ECAC9" stroke-width="5" stroke-linecap="round"/>',
 frame:'<path d="M10 40 V12 H38 V40" fill="none" stroke="#ECE5DD" stroke-width="4" stroke-linejoin="round"/><path d="M10 40 V12" stroke="#E5DA1A" stroke-width="5"/>',
 wind:'<path d="M6 18h26M6 30h20M30 10l8 8-8 8" fill="none" stroke="#ECE5DD" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
 heart:'<path d="M24 40s-13-8-16-16c-2-6 2-12 8-12 4 0 6 2 8 5 2-3 4-5 8-5 6 0 10 6 8 12-3 8-16 16-16 16z" fill="#2f7bff"/>'};
const HOW={
 shoot:[['arrow','Tap to aim','The arrow swings across the goal. Tap to lock your side.'],['power','Tap for power','Low stays low. Past the line flies over. Middle plus low power is a Panenka.'],['dive','Drag to dive','In goal, touch anywhere and slide. Up for high. A ghost shows your dive.'],['dots','5 kicks each','Most goals wins. Still tied? Sudden death.']],
 target:[['wave','One tap to shoot','The arrow sweeps side to side and drifts up and down. Tap and the ball goes right there.'],['face','Pick your coach','Coach Giancarlo, Coach Ethan or Coach Colin. Their face moves around the goal, holds still for your first shot, and freezes while the ball is in the air.'],['plus','Rack up points','1 for a hit, 2 for a bullseye, +1 bonus once you hit 3 in a row.'],['clock','30 seconds','The clock starts on your first shot. Beat your best score.']],
 wood:[['frame','Left, bar, right','Hit the left post, then the crossbar, then the right post. The glowing part is next.'],['power','Two taps','Tap for your side, then tap for power. High power reaches the crossbar.'],['wind','Read the wind','The number above the goal is the wind. Wind 2 to the right? Aim 2 marks to the left. On the crossbar the wind blows up or down: use the marks beside the posts.'],['heart','3 lives, 8 seconds','Missing the frame or running out the shot clock costs a life. Solo: fewest shots. Two players: first around wins.']]};
const modeKey=m=>m==='target'?'target':m==='wood'?'wood':'shoot';
let seenHow={};try{seenHow=JSON.parse(localStorage.getItem('solShootHow2')||'{}')||{}}catch(e){}
try{if(localStorage.getItem('solShootHow')==='1')seenHow.shoot=true}catch(e){}
let pendingMode=null,howKey='shoot';
function showHow(k){howKey=k;document.querySelectorAll('#how .tab').forEach(t=>{const on=t.dataset.k===k;t.classList.toggle('on',on);t.setAttribute('aria-selected',on)});
  $('howSteps').innerHTML=HOW[k].map(([ic,t,d])=>`<div class="step"><svg viewBox="0 0 48 48" aria-hidden="true">${IC[ic]}</svg><div><b>${t}</b><span>${d}</span></div></div>`).join('');
  $('howGo').textContent=pendingMode?"Let's play":'Got it'}
document.querySelectorAll('#how .tab').forEach(t=>t.onclick=()=>showHow(t.dataset.k));
function openHow(k){$('menu').classList.remove('on');$('how').classList.add('on');showHow(k)}
function goMode(m){SFX.init();const k=modeKey(m);if(!seenHow[k]){pendingMode=m;openHow(k);return}start(m)}
$('howBtn').onclick=()=>{pendingMode=null;openHow('shoot')};
$('howBack').onclick=()=>{pendingMode=null;$('how').classList.remove('on');$('menu').classList.add('on')};
$('howGo').onclick=()=>{if(pendingMode)seenHow[modeKey(pendingMode)]=true;try{localStorage.setItem('solShootHow2',JSON.stringify(seenHow))}catch(e){}$('how').classList.remove('on');if(pendingMode&&S.ready)start(pendingMode);else $('menu').classList.add('on');pendingMode=null};
function pressGo(id,m){const b=$(id);b.classList.add('pressed');setTimeout(()=>{b.classList.remove('pressed');goMode(m)},160)}
/* home tiles: Play solo goes straight to vs CPU / solo; Pass & Play to the two-player modes */
const tileGo=(id,fn)=>{$(id).onclick=()=>{const b=$(id);b.classList.add('pressed');setTimeout(()=>{b.classList.remove('pressed');$('menu').classList.remove('on');fn()},160)}};
tileGo('goPen',()=>goMode('cpu'));tileGo('goPenPvp',()=>goMode('pvp'));
$('goCpu').onclick=()=>{$('penSel').classList.remove('on');goMode('cpu')};$('goPvp').onclick=()=>{$('penSel').classList.remove('on');goMode('pvp')};
$('penBack').onclick=()=>{$('penSel').classList.remove('on');$('menu').classList.add('on')};$('goTp').onclick=()=>{const b=$('goTp');b.classList.add('pressed');setTimeout(()=>{b.classList.remove('pressed');tpMenuBest();$('menu').classList.remove('on');$('tpSel').classList.add('on')},160)};
$('tpBack').onclick=()=>{$('tpSel').classList.remove('on');$('menu').classList.add('on')};
$('coaches').innerHTML=COACHES.map(c=>`<button class="coach" data-coach="${c.id}"><img src="${c.img}" alt=""><span class="cn"><small>Coach</small>${c.name}</span><span class="cb"></span></button>`).join('');
for(const c of COACHES){const b=document.querySelector(`[data-coach="${c.id}"]`);b.onclick=()=>{b.classList.add('pressed');setTimeout(()=>{b.classList.remove('pressed');TP.coach=c;TP.best=coachBest(c);setTargetImage(c.img);tpHud&&tpHud();$('tpSel').classList.remove('on');goMode('target')},160)}}tpMenuBest();
tileGo('goWood',()=>{WD.pvp=false;goMode('wood')});tileGo('goWoodDuo',()=>{WD.pvp=true;goMode('wood')});
$('wdSolo').onclick=()=>{WD.pvp=false;$('woodSel').classList.remove('on');goMode('wood')};
$('wdDuo').onclick=()=>{WD.pvp=true;$('woodSel').classList.remove('on');goMode('wood')};
$('wdBack').onclick=()=>{$('woodSel').classList.remove('on');$('menu').classList.add('on')};
wdMenuBest();
function setPaused(v){S.paused=v;$('pause').classList.toggle('on',v)}
$('pauseBtn').onclick=e=>{e.stopPropagation();if(S.phase!=='menu'&&S.phase!=='over')setPaused(true)};
$('pauseBtn').addEventListener('pointerdown',e=>e.stopPropagation());
$('pResume').onclick=()=>setPaused(false);
$('pRestart').onclick=()=>{setPaused(false);tl.on=false;$('cov').classList.remove('on');if(S.online&&S.online.solo)return start(S.mode);begin()};
$('pMenu').onclick=()=>{setPaused(false);tl.on=false;TP.running=false;document.body.classList.remove('tpm','wdm');wdGlow(null);tgt.visible=false;S.phase='menu';hint('');$('cov').classList.remove('on');$('banner').classList.remove('on');$('pow').classList.remove('on');ghost.root.visible=false;$('menu').classList.add('on')};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!S.attract&&['aimDir','aimPow','keep','play','wait'].includes(S.phase))setPaused(true)});$('again').onclick=()=>{SFX.init();$('end').classList.remove('on');if(S.online&&S.online.solo)return start(S.mode);begin()};
/* music: louder on the home screen, quieter once a game is on */
const musicLevel=()=>SFX.music&&SFX.music($('menu').classList.contains('on')||S.phase==='menu'?'menu':'play');
new MutationObserver(musicLevel).observe($('menu'),{attributes:true,attributeFilter:['class']});
function muteLabel(){$('mute').setAttribute('aria-label',SFX.muted?'Sound off':'Sound on');$('mute').classList.toggle('off',SFX.muted)}
$('mute').onclick=e=>{e.stopPropagation();SFX.init();SFX.toggleMute();muteLabel()};muteLabel();
function musicLabel(){const off=SFX.musicOff;$('musicBtn').classList.toggle('off',off);$('musicBtn').setAttribute('aria-pressed',off?'false':'true');$('musicBtn').setAttribute('aria-label',off?'Music off':'Music on');$('pMusic').textContent=off?'Music: Off':'Music: On'}
const flipMusic=e=>{e.stopPropagation();SFX.init();SFX.toggleMusic();musicLabel()};
$('musicBtn').onclick=flipMusic;$('pMusic').onclick=flipMusic;$('musicBtn').addEventListener('pointerdown',e=>e.stopPropagation());musicLabel();
$('mute').addEventListener('pointerdown',e=>e.stopPropagation());
$('toMenu').onclick=()=>{$('end').classList.remove('on');document.body.classList.remove('tpm','wdm');wdGlow(null);tgt.visible=false;$('menu').classList.add('on');S.phase='menu'};

/* ---------- input ---------- */
let drag=null;const ray=new THREE.Raycaster(),gp=new THREE.Plane(V3(0,0,1),0),hitV=V3();
function goalPoint(e){const r=stage.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-((e.clientY-r.top)/r.height)*2+1},cam);
  if(!ray.ray.intersectPlane(gp,hitV))return{x:0,y:1};return{x:clamp(hitV.x,-3.5,3.5),y:clamp(hitV.y,0.2,2.4)}}
function showGhost(k){
  S.kp=k;ghost.root.visible=true;ghost.root.scale.setScalar(keeper.scale||1);
  if(isCentral(k)){ghost.root.position.set(k.x*.4,clamp(k.y-1.7,0,0.35),KEEP_Z);ghost.root.rotation.set(0,0,0);pose(ghost,k.y>1.7?POSE.dive:POSE.stand,1,30);return}
  const to=diveTo(k.x,k.y);ghost.root.position.set(to.x,to.y,KEEP_Z);ghost.root.rotation.set(0,0,to.r);pose(ghost,POSE.dive,1,30);
}
/* keeper control is relative: wherever the finger lands is the middle, slide to aim */
let org=null;
function dragPoint(e){const dx=e.clientX-org.x,dy=e.clientY-org.y;return{x:clamp(dx/120*3.3,-3.5,3.5),y:clamp(0.45-dy/80*1.9,0.25,2.4)}}
stage.addEventListener('pointerdown',e=>{SFX.init();if(S.paused)return;if(S.phase==='aimDir'||S.phase==='aimPow'){tapAim();return}
  if(S.phase==='keep'){tipHide('keep');drag=true;org={x:e.clientX,y:e.clientY};showGhost({x:0,y:0.45});try{stage.setPointerCapture(e.pointerId)}catch(_){}}});
stage.addEventListener('pointermove',e=>{if(S.phase!=='keep'||!drag)return;showGhost(dragPoint(e))});
stage.addEventListener('pointerup',e=>{if(S.phase!=='keep'||!drag)return;drag=null;const k=dragPoint(e);showGhost(k);S.phase='wait';
  if(S.mode==='pvp')setTimeout(()=>{ghost.root.visible=false;S.kp=null;hint('');cover('Both players, watch','The keeper has picked. Hold the phone where you can both see.','Take the kick',()=>playKick(k))},300);
  else if(S.mode==='online')setTimeout(()=>window.OnlinePlay.dive(k),300);
  else setTimeout(()=>playKick(k),300)});
addEventListener('keydown',e=>{if((S.phase==='aimDir'||S.phase==='aimPow')&&(e.key===' '||e.key==='Enter'))tapAim();
  else if(S.phase==='keep'){const y=e.shiftKey?1.9:0.6,k=e.key==='ArrowLeft'?{x:-2.4,y}:e.key==='ArrowRight'?{x:2.4,y}:(e.key===' '||e.key==='ArrowUp')?{x:0,y:1}:null;if(!k)return;if(S.mode==='online'){S.phase='wait';window.OnlinePlay.dive(k)}else playKick(k)}});

/* ---------- arrow, power and ghost line ---------- */
const GOLD='#E5DA1A';
function beat(t,per){const ph=(t%per)/per;return Math.exp(-Math.pow(ph/.045,2))+Math.exp(-Math.pow((ph-1)/.045,2))+.65*Math.exp(-Math.pow((ph-.2)/.05,2))}
const tv=V3();
function proj(v){tv.copy(v).project(cam);return[(tv.x+1)/2*arrowC.clientWidth,(1-tv.y)/2*arrowC.clientHeight]}
const tri=u=>1-Math.abs((u%2)-1);
function drawArrow(now){
  const dpr=Math.min(window.devicePixelRatio||1,2),W=arrowC.clientWidth,H=arrowC.clientHeight;
  if(arrowC.width!==Math.round(W*dpr)){arrowC.width=Math.round(W*dpr);arrowC.height=Math.round(H*dpr)}
  actx.setTransform(dpr,0,0,dpr,0,0);actx.clearRect(0,0,W,H);
  if((S.phase==='keep'||S.phase==='wait')&&ghost.root.visible&&S.kp){
    const a=proj(V3(0,1.15*(keeper.scale||1),KEEP_Z)),b=proj(V3(S.kp.x,S.kp.y,0));
    const gr=actx.createLinearGradient(a[0],a[1],b[0],b[1]);gr.addColorStop(0,`rgba(${S.ghostRGB},0)`);gr.addColorStop(1,`rgba(${S.ghostRGB},1)`);
    actx.strokeStyle=gr;actx.lineWidth=5;actx.lineCap='round';actx.setLineDash([2,10]);actx.beginPath();actx.moveTo(a[0],a[1]);actx.quadraticCurveTo((a[0]+b[0])/2,Math.min(a[1],b[1])-30,b[0],b[1]);actx.stroke();actx.setLineDash([]);
    actx.strokeStyle=`rgba(${S.ghostRGB},1)`;actx.lineWidth=3;actx.beginPath();actx.arc(b[0],b[1],14,0,7);actx.stroke();
  }
  if(S.phase!=='aimDir'&&S.phase!=='aimPow')return;
  const sd=S.mode!=='target'&&sudden(),t=(now-S.aimT0)/1000;
  {const pr=pressure(),per=sd?.5:.9-.3*pr,ph=(t%per)/per,lp=S.lastPh==null?ph:S.lastPh;if(ph<lp)SFX.heart(true,pr);else if(lp<0.2&&ph>=0.2)SFX.heart(false,pr);S.lastPh=ph;
   if(pr>=1&&!S.hushed&&!S.attract){S.hushed=true;SFX.hush()}}   // the beat builds kick by kick; on a kick that can decide it the crowd goes quiet
  if(S.phase==='aimDir'&&S.mode==='target'){const u=tri(t/1.3);S.x=-3.2+6.4*lerp(u,.5-.5*Math.cos(u*Math.PI),.5);S.ty=1.2+0.85*Math.sin(t*3.1)}
  else if(S.phase==='aimDir'){const u=tri(t/(S.mode==='wood'?1.1:sd?1.1:1.65));S.x=-XMAX+2*XMAX*lerp(u,.5-.5*Math.cos(u*Math.PI),.5)}
  let ty=1.1;
  if(S.phase==='aimPow'){const u=tri((now-S.powT0)/1000/(S.mode==='target'?.85:S.mode==='wood'?.8:sd?.8:1.15));S.p=u;ty=tyOf(u);$('powF').style.height=(u*100)+'%'}
  if(S.mode==='target'&&S.phase==='aimDir')ty=S.ty;
  const x=S.x,b=beat(t,sd?.52:.86),chip=S.mode!=='wood'&&S.phase==='aimPow'&&Math.abs(x)<0.9&&ty<1.1;
  const tip=V3(x,chip?1.3:ty,0);
  const p0=V3(SPOT.x,0.25,SPOT.z-0.4),c=p0.clone().lerp(tip,.5);c.y=chip?3.4:Math.max(p0.y,tip.y)*.6+.3;
  const pts=[];for(let i=0;i<=24;i++){const k=i/24,a=p0.clone().multiplyScalar((1-k)*(1-k)).add(c.clone().multiplyScalar(2*k*(1-k))).add(tip.clone().multiplyScalar(k*k));pts.push(proj(a))}
  /* futuristic beam in the kicker's team colour */
  const yel=S.turn===1,MAIN=yel?'#E5DA1A':'#2f7bff',LITE=yel?'#fff6a8':'#a9c8ff',CORE=yel?'255,251,224':'225,236,255';
  const path=(a,z)=>{actx.beginPath();for(let i=a;i<=z;i++){const p=pts[i];i===a?actx.moveTo(p[0],p[1]):actx.lineTo(p[0],p[1])}};
  actx.lineCap='round';actx.lineJoin='round';
  // soft outer glow
  actx.shadowColor=MAIN;actx.shadowBlur=18+16*b;actx.strokeStyle=MAIN;actx.globalAlpha=.28+.12*b;actx.lineWidth=11+6*b;path(2,22);actx.stroke();
  // bright core, fading in from the ball
  const [ax,ay]=pts[0],[zx,zy]=pts[22],gr=actx.createLinearGradient(ax,ay,zx,zy);gr.addColorStop(0,'rgba('+CORE+',0)');gr.addColorStop(.35,MAIN);gr.addColorStop(1,LITE);
  actx.shadowBlur=10+10*b;actx.globalAlpha=1;actx.strokeStyle=gr;actx.lineWidth=3.2+1.6*b;path(0,22);actx.stroke();
  // energy pulses travelling up the beam
  actx.shadowBlur=8;actx.strokeStyle='rgba('+CORE+',.95)';actx.lineWidth=3;actx.setLineDash([5,28]);actx.lineDashOffset=-(now*0.09)%33;path(3,22);actx.stroke();actx.setLineDash([]);
  // simple target: a dot inside one thin ring
  const [rx,ry]=proj(tip),rr=9+3*b;
  actx.shadowBlur=10;actx.fillStyle=LITE;actx.beginPath();actx.arc(rx,ry,3.5+1*b,0,7);actx.fill();
  actx.strokeStyle=MAIN;actx.lineWidth=2;actx.globalAlpha=.85;actx.beginPath();actx.arc(rx,ry,rr,0,7);actx.stroke();
  actx.globalAlpha=1;actx.shadowBlur=0;
}

/* ---------- loop ---------- */
const clock=new THREE.Clock(),hp=V3(),spinAx=V3(1,0,0);let camFollow=0;
function fitCam(){
  const w=stage.clientWidth,h=stage.clientHeight,asp=w/h;
  R.setSize(w,h,false);cam.aspect=asp;cam.fov=asp<.8?62:asp<1.2?56:52;
  const hf=Math.atan(Math.tan(rad(cam.fov/2))*asp);const d=clamp(4.4/Math.tan(hf),16.5,22);
  camBase.pos.set(0.15,asp<.8?2.45:3.0,d);camBase.look.set(0,asp<.8?0.75:0.55,0);cam.updateProjectionMatrix();
}
new ResizeObserver(fitCam).observe(stage);fitCam();
/* automatic quality: if frames drop, draw at a lower sharpness until it runs smoothly; remembered on this phone */
const QL=[2,1.5,1.25,1],Q={lv:0,t:[],last:0,start:performance.now()};
try{localStorage.removeItem('solShootQ');Q.lv=Math.min(QL.length-1,Math.max(0,+localStorage.getItem('solShootQ2')||0))}catch(e){}   // Q2: phones re-check their speed with the lighter crowd
function qApply(){R.setPixelRatio(Math.min(window.devicePixelRatio||1,QL[Q.lv]));fitCam();if(CROWD)CROWD.setLight(Q.lv>=2)}
function qFeed(ms,now){
  if(now-Q.start<2500||ms>100)return;Q.t.push(ms);if(Q.t.length<90)return;
  const avg=Q.t.reduce((a,b)=>a+b,0)/Q.t.length;Q.t=[];
  if(avg>22&&Q.lv<QL.length-1){Q.lv++;try{localStorage.setItem('solShootQ2',String(Q.lv))}catch(e){}qApply()}
}
if(Q.lv)qApply();
function tick(){
  requestAnimationFrame(tick);
  const rawDt=Math.min(clock.getDelta(),0.05),now=performance.now();let dt=S.paused?0:rawDt;
  if(CROWD)CROWD.update(rawDt);
  if(Q.last&&!document.hidden)qFeed(now-Q.last,now);Q.last=now;
  if(S.attract&&tl.on&&ATT.slow){const t=tl.t,a=0.6,b=0.78,r=0.05;const f=t<a-r||t>b+r?1:t<a?1-(t-(a-r))/r*0.8:t>b?0.2+(t-b)/r*0.8:0.2;dt*=f}
  $('pauseBtn').classList.toggle('hide',S.paused||S.attract||!['aimDir','aimPow','keep','play','wait'].includes(S.phase));
  if(tl.on){tl.t+=dt;while(tl.ev.length&&tl.ev[0][0]<=tl.t)tl.ev.shift()[1]();if(S.stopAt!=null&&tl.t>=S.stopAt){S.paused=true;S.stopAt=null}
    if(tl.t<=tl.run){const k=easeOut(Math.min(tl.t/tl.run,1)*.9+.1*Math.min(tl.t/tl.run,1));shooter.root.position.lerpVectors(S0,S1,Math.min(tl.t/tl.run,1)*(.85+.15*k))}}
  /* keeper */
  gkTick();gxTick();skTick();
  if(K.mode==='dive'){K.t+=dt;const u=Math.min(K.t/K.dur,1),e=easeOut(u);
    keeper.root.position.x=lerp(K.from.x,K.to.x,e);keeper.root.position.y=lerp(K.from.y,K.to.y,e)+Math.sin(Math.PI*u)*.22;keeper.root.rotation.z=lerp(K.from.r,K.to.r,e);
    if(u>=1){SFX.thud(.45);K.mode='land';K.t=0;K.from={x:keeper.root.position.x,y:keeper.root.position.y,r:keeper.root.rotation.z};K.to={x:K.from.x+K.s*.3,y:0.13,r:-K.s*1.47}}}
  else if(K.mode==='land'){K.t+=dt;const u=Math.min(K.t/.5,1),e=easeIO(u);
    keeper.root.position.x=lerp(K.from.x,K.to.x,e);keeper.root.position.y=lerp(K.from.y,K.to.y,e);keeper.root.rotation.z=lerp(K.from.r,K.to.r,e);if(u>=1)K.mode='down'}
  else if(K.mode==='roar'){K.t+=dt;const u=easeIO(Math.min(K.t/0.45,1));keeper.root.position.x=K.from.x*(1-u*.3);keeper.root.position.y=lerp(K.from.y,0,u)+(u>=1?Math.abs(Math.sin(K.t*7))*0.05:0);keeper.root.rotation.z=lerp(K.from.r,0,u)}
  else if(K.mode==='hop'){K.t+=dt;const u=Math.min(K.t/K.dur,1);keeper.root.position.y=Math.sin(Math.PI*u)*.32;if(u>=1){K.mode='idle';pose(keeper,POSE.ready,1,10);keeper.root.position.y=-0.11}}
  else if(K.mode==='getup'){K.t+=dt;const u=easeIO(Math.min(K.t/0.55,1));keeper.root.position.x=lerp(K.from.x,K.from.x*0.8,u);keeper.root.position.y=lerp(K.from.y,0,u);keeper.root.rotation.z=lerp(K.from.r,0,u)}
  else if(K.mode==='idle'&&keeper){keeper.root.position.x=0.12*Math.sin(now/650);keeper.root.position.y=-0.11+Math.abs(Math.sin(now/170))*.035}
  /* ball */
  if(B.mode==='fly'){B.t+=dt;const k=Math.min(B.t/B.dur,1);const a=1-k;
    ball.position.set(a*a*B.p0.x+2*a*k*B.c.x+k*k*B.p1.x,a*a*B.p0.y+2*a*k*B.c.y+k*k*B.p1.y,a*a*B.p0.z+2*a*k*B.c.z+k*k*B.p1.z);
    spinAx.set(B.p1.z-B.p0.z,0,-(B.p1.x-B.p0.x)).normalize();ball.rotateOnWorldAxis(spinAx,dt*(B.dur>0.9?-9:28))}
  else if(B.mode==='net'){const N=B.net;N.t+=dt;const d=Math.max(netAmp(N.b),0)*(N.b.w??1);ball.position.copy(N.P).addScaledVector(N.n,d);
    if(N.t>0.3){B.mode='phys';B.vel.copy(N.n).multiplyScalar(-1.1);B.vel.y-=0.4;B.contain=true}}
  else if(B.mode==='phys'){for(let i=0;i<4&&B.mode==='phys';i++)physStep(dt/4)}
  else if(B.mode==='held'){B.heldT+=dt;if(!B.hug&&B.heldT>0.2&&K.mode!=='roar'&&K.mode!=='clip'){B.hug=true;pose(keeper,POSE.hug,1,14)}
    if(B.hug){keeper.chest.getWorldPosition(hp);hp.z+=0.2*(keeper.scale||1)}else handsPos(keeper,hp);ball.position.lerp(hp,Math.min(1,dt*25))}
  updateNets(dt);
  /* characters */
  celebTick(dt);srTick(dt);tgtTick(dt);wdTick(dt);
  if(S.hopT>=0&&shooter){S.hopT+=dt;shooter.root.position.y=Math.sin(Math.min(S.hopT/0.35,1)*Math.PI)*0.07;if(S.hopT>0.35){S.hopT=-1;shooter.root.position.y=0}}
  if(shooter&&keeper&&ghost){shooter.mixer.update(dt);applyPose(shooter,dt);keeper.mixer.update(dt);applyPose(keeper,dt);if(ghost.root.visible){ghost.mixer.update(dt);applyPose(ghost,dt*4)}}
  /* camera */
  camPush.t+=(camPush.v-camPush.t)*Math.min(1,dt*1.6);
  camFollow+=((CEL.on?1:0)-camFollow)*Math.min(1,dt*2.2);
  cam.position.copy(camBase.pos);cam.position.z-=camPush.t*1.1*(1-camFollow);cam.position.x-=camPush.t*.3*(1-camFollow);
  const sp=shooter?shooter.root.position:camBase.look;
  cam.position.x+=sp.x*0.6*camFollow;cam.position.z+=1.2*camFollow;cam.position.y+=0.15*camFollow;
  cam.lookAt(lerp(camBase.look.x,sp.x,camFollow*0.9),lerp(camBase.look.y+camPush.t*.15,1.0,camFollow),lerp(camBase.look.z,sp.z-3,camFollow*0.9));
  HERO.k+=((heroOn()?1:0)-HERO.k)*Math.min(1,dt*3.6);HERO.t+=dt;
  if(!S.attract&&heroOn()&&S.ready&&S.phase==='menu'&&!tl.on)attractStart();
  if(S.attract&&!heroOn())attractStop();
  if(S.attract&&S.paused&&S.stopAt==null&&!window.__reelHold){S.paused=false;$('pause').classList.remove('on')}
  if(HERO.k>0.002&&shooter){let hx,hy,hz,lx,ly,lz;
    if(S.attract){let cc=ATT.cuts[0][1];for(const q of ATT.cuts)if(tl.t>=q[0])cc=q[1];if(cc!==ATT.c){ATT.c=cc;ATT.t=0}ATT.t+=dt;const c=ATT.cams[ATT.c],u=Math.min(1,ATT.t/4);hx=c.pos.x+c.dolly.x*u;hy=c.pos.y+c.dolly.y*u;hz=c.pos.z+c.dolly.z*u;lx=c.look.x;ly=c.look.y;lz=c.look.z}
    else{const p=shooter.root.position,a=Math.sin(HERO.t*0.25)*HERO.drift;
    hx=p.x+HERO.off.x*Math.cos(a)+HERO.off.z*Math.sin(a)*0.3;hy=HERO.off.y+Math.sin(HERO.t*0.4)*0.05;hz=p.z+HERO.off.z;lx=p.x+HERO.look.x;ly=HERO.look.y;lz=p.z+HERO.look.z}
    const e=HERO.k*HERO.k*(3-2*HERO.k);cam.position.set(lerp(cam.position.x,hx,e),lerp(cam.position.y,hy,e),lerp(cam.position.z,hz,e));
    cam.lookAt(lerp(camBase.look.x,lx,e),lerp(camBase.look.y,ly,e),lerp(camBase.look.z,lz,e))}
  R.render(scene,cam);drawArrow(now);
}

/* ---------- load ---------- */
function toGLB(txt){
  const j=JSON.parse(txt),uri=j.buffers[0].uri;delete j.buffers[0].uri;
  const bin=atob(uri.slice(uri.indexOf(',')+1)),n=bin.length,pad=(4-n%4)%4;
  let js=JSON.stringify(j);while(js.length%4)js+=' ';
  const jb=new TextEncoder().encode(js),total=12+8+jb.length+8+n+pad,out=new ArrayBuffer(total),dv=new DataView(out),u8=new Uint8Array(out);
  dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,total,true);
  dv.setUint32(12,jb.length,true);dv.setUint32(16,0x4E4F534A,true);u8.set(jb,20);
  let o=20+jb.length;dv.setUint32(o,n+pad,true);dv.setUint32(o+4,0x004E4942,true);o+=8;
  for(let i=0;i<n;i++)u8[o+i]=bin.charCodeAt(i);
  return out;
}
gkLoad();gxLoad();skLoad();
fetch('vendor/xbot.json').then(r=>r.text()).then(t=>{const buf=toGLB(t);
  const L=new THREE.GLTFLoader();
  L.parse(buf.slice(0),'',g1=>{shooter=makeChar(g1);
    L.parse(buf.slice(0),'',g2=>{keeper=makeChar(g2);
     L.parse(buf.slice(0),'',g3=>{ghost=makeChar(g3,true);pose(ghost,POSE.dive,1,30);ghost.w=1;ghost.root.visible=false;
      S.ready=true;resetScene();render();
      $('goCpu').disabled=false;$('goCpu').textContent='Vs Computer';$('goPvp').disabled=false;window.READY=1;
    })})});
}).catch(e=>{$('goCpu').textContent='Could not load players';console.error(e)});
requestAnimationFrame(tick);

/* test hooks */
window.G={keeperClips:()=>{let gx=0;for(const a of GXA)if(a.isScheduled()&&a.getEffectiveWeight()>0.01)gx++;return{gx,played:GX.n>0,mode:K.mode}},crowd:()=>CROWD&&{count:CROWD.count,shown:CROWD.shown()},tipsDone,skipReplay,quality:()=>({lv:Q.lv,pr:R.getPixelRatio()}),qFeed:(ms,n)=>{Q.start=-1e9;for(let i=0;i<n;i++)qFeed(ms,performance.now())},ghostDemo:()=>demoOn,newWind,COACHES,goMenu:()=>{for(const id of ['end','cov','penSel','tpSel','woodSel'])$(id).classList.remove('on');document.body.classList.remove('tpm','wdm');wdGlow(null);tgt.visible=false;S.phase='menu';$('menu').classList.add('on')},HERO,SK,SM,celTest:(ty)=>{startCeleb();CEL.type=ty;CEL.clip=false},S0,TP0,ATT,REEL,attractStop,attractKickRef:()=>attractKick(),shooterRef:()=>shooter,feet:()=>{const k=keeper,v=V3(),r={};for(const n of ["LeftToe_End","RightToe_End","LeftFoot","RightFoot","Hips","Head"]){const b=k.root.getObjectByName("mixamorig"+n);if(b){b.getWorldPosition(v);r[n]=+v.y.toFixed(2)}}r.rootY=+k.root.position.y.toFixed(2);r.mode=K.mode;r.act=k.act?k.act.getClip().name:null;return r},stopAt:t=>{S.stopAt=t;S.paused=false},GK,keeperRef:()=>keeper,wdWindUI,WD,wdHit,FRAME,tpArr:()=>0,tgt,TP,setTargetImage,startKick:()=>startKick(),CEL,tl,K,celeb:t=>{startCeleb();if(t)CEL.type=t},roar:()=>startRoar(),end:w=>end(w),S,start,begin,tapAim,playKick,makeShot,shot:(x,p,kp)=>{S.shot=makeShot(x,p);playKick(kp)},ghostTest:k=>{S.phase='keep';drag=true;showGhost(k)},K,B};
}
