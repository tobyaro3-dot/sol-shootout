/* Silhouette players: dark figures, Sol trim that catches the floodlights */
window.Looks=(()=>{
const lin=h=>new THREE.Color(h).convertSRGBToLinear();
/* team looks: trim colours glow, body stays dark */
const TEAMS=[
  /* blue team: navy away kit */
  {rim:'#2f7bff',trim:'#2f7bff',accent:'#2f7bff',num:'10',text:'#2f7bff',numC:'#2f7bff',
   kit:{shirt:'#1c2a4c',sleeve:'#1c2a4c',collar:'#1c2a4c',shorts:'#1c2a4c',socks:'#1c2a4c',print:'#e8ebef'}},
  /* yellow team: white home kit, navy sleeves */
  {rim:'#E5DA1A',trim:'#E5DA1A',accent:'#E5DA1A',num:'9',text:'#E5DA1A',numC:'#E5DA1A',
   kit:{shirt:'#d6dae0',sleeve:'#1c2a4c',collar:'#1c2a4c',shorts:'#d6dae0',socks:'#d6dae0',print:'#1c2a4c'}}
];
const TEAMHEX=[0x2f7bff,0xE5DA1A];
const FRAG=`
uniform vec3 uRim,uTrim,uAccent;uniform float uLong;
uniform vec4 uT,uL,uL2,uCrestBox,uBackBox,uSponBox;
uniform sampler2D uCrest,uBack,uSpon;
uniform float uKit,uNeckY;uniform vec3 uShirt,uSleeve,uCollar,uShorts,uSocks,uPrint;
varying vec3 vBind;varying vec4 vPart;
vec3 dec(vec3 c){return pow(c,vec3(2.2));}
vec3 kitCol(){
  vec3 p=vBind;vec4 w=vPart;float m=max(max(w.x,w.y),max(w.z,w.w));vec3 skin=vec3(0.016,0.026,0.036);
  if(w.w==m) return skin;
  if(w.z==m){if(p.y<uL.w&&p.y>uL2.x) return uSocks;if(p.y>uL.z) return uShorts;return skin;}
  if(w.y==m){float d=abs(p.x)-uT.x,sl=uLong>0.5?(uT.z-uT.x):(uT.y-uT.x)*0.5;return d<sl?uSleeve:skin;}
  if(p.y<uL.y) return uShorts;
  vec3 c=p.y>uNeckY-0.045?uCollar:uShirt;
  if(abs(p.x)>uT.x-0.02) c=uSleeve;
  vec2 cu=(p.xy-uCrestBox.xy)/uCrestBox.zw+0.5;
  if(p.z>0.0&&cu.x>0.0&&cu.x<1.0&&cu.y>0.0&&cu.y<1.0){vec4 t=texture2D(uCrest,cu);c=mix(c,dec(t.rgb),t.a);}
  vec2 su=(p.xy-uSponBox.xy)/uSponBox.zw+0.5;
  if(p.z>0.0&&su.x>0.0&&su.x<1.0&&su.y>0.0&&su.y<1.0){float a=texture2D(uSpon,vec2(su.x,su.y)).a;c=mix(c,uPrint,a);}
  vec2 bu=(p.xy-uBackBox.xy)/uBackBox.zw+0.5;
  if(p.z<0.0&&bu.x>0.0&&bu.x<1.0&&bu.y>0.0&&bu.y<1.0){float a=texture2D(uBack,vec2(1.0-bu.x,bu.y)).a;c=mix(c,uPrint,a);}
  return c;
}
vec3 baseCol(){
  if(uKit>0.5) return kitCol();
  vec3 p=vBind;vec4 w=vPart;float m=max(max(w.x,w.y),max(w.z,w.w));
  if(w.z==m&&p.y<uL.w&&p.y>uL2.x) return vec3(0.010,0.016,0.022);
  if(w.z==m&&p.y>uL.z) return vec3(0.006,0.010,0.016);
  if(w.x==m&&p.y<uL.y) return vec3(0.006,0.010,0.016);
  return vec3(0.016,0.026,0.036);
}
vec3 trimCol(){
  vec3 p=vBind;vec4 w=vPart;float m=max(max(w.x,w.y),max(w.z,w.w));
  if(w.y==m){float ax=abs(p.x),d=ax-uT.x,sl=uLong>0.5?(uT.z-uT.x):(uT.y-uT.x)*0.5;
    if(d<sl&&d>sl-0.03) return uTrim;
    if(uLong>0.5&&ax>uT.z) return uAccent*0.8;
    return vec3(0.0);}
  if(w.z==m){if(abs(p.y-uL.w)<0.02) return uTrim;if(abs(p.y-uL.z)<0.012) return uAccent;return vec3(0.0);}
  if(w.x==m){
    if(abs(p.y-uL.y)<0.014) return uAccent;
    if(uKit>0.5) return vec3(0.0);
    vec2 cu=(p.xy-uCrestBox.xy)/uCrestBox.zw+0.5;
    if(p.z>0.0&&cu.x>0.0&&cu.x<1.0&&cu.y>0.0&&cu.y<1.0){vec4 t=texture2D(uCrest,cu);return dec(t.rgb)*t.a*0.9;}
    vec2 bu=(p.xy-uBackBox.xy)/uBackBox.zw+0.5;
    if(p.z<0.0&&bu.x>0.0&&bu.x<1.0&&bu.y>0.0&&bu.y<1.0){vec4 t=texture2D(uBack,vec2(1.0-bu.x,bu.y));return dec(t.rgb)*t.a;}
  }
  return vec3(0.0);
}`;
let crestTex=null;
let sponTex=null;
function spon(){if(sponTex)return sponTex;const c=document.createElement('canvas');c.width=512;c.height=150;const g=c.getContext('2d');
  g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle='#fff';
  const draw=()=>{g.clearRect(0,0,512,150);g.font='800 96px "Barlow Condensed",Arial,sans-serif';g.fillText('ROOTED',256,92);
    g.font='700 30px "Barlow",Arial,sans-serif';const t='C R E A T I V E';g.fillText(t,256,136);sponTex.needsUpdate=true};
  sponTex=new THREE.CanvasTexture(c);draw();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(draw);return sponTex}
function crest(){if(!crestTex){crestTex=new THREE.TextureLoader().load('crest.png')}return crestTex}
function cat(n){n=n.replace('mixamorig','');if(/Head|Neck|Eye/.test(n))return 3;if(/Shoulder/.test(n))return 0;if(/Arm|Hand|Thumb|Index|Middle|Ring|Pinky/.test(n))return 1;if(/Leg|Foot|Toe/.test(n))return 2;return 0}
const wp=o=>{const v=new THREE.Vector3();o.getWorldPosition(v);return v};

function prepare(ch){
  const root=ch.root;root.updateMatrixWorld(true);
  const B=n=>wp(root.getObjectByName('mixamorig'+n));
  const top=B('HeadTop_End'),neck=B('Neck'),sp1=B('Spine1'),sp2=B('Spine2'),hips=B('Hips'),
    arm=B('LeftArm'),fore=B('LeftForeArm'),hand=B('LeftHand'),knee=B('LeftLeg'),ankle=B('LeftFoot');
  ch.H0=top.y;
  const back=document.createElement('canvas');back.width=256;back.height=200;
  const backTex=new THREE.CanvasTexture(back);
  const U={uRim:{value:lin('#7ECAC9')},uTrim:{value:lin('#7ECAC9')},uAccent:{value:lin('#E5DA1A')},uLong:{value:0},
    uT:{value:new THREE.Vector4(Math.abs(arm.x),Math.abs(fore.x),Math.abs(hand.x)-0.01,0)},
    uL:{value:new THREE.Vector4(hips.y,hips.y-0.07,knee.y+0.5*(hips.y-knee.y),knee.y-0.12)},
    uL2:{value:new THREE.Vector4(ankle.y+0.04,Math.abs(arm.x),sp2.y+0.04,sp1.y)},
    uCrestBox:{value:new THREE.Vector4(Math.abs(arm.x)*0.52,sp2.y+(neck.y-sp2.y)*0.3,0.07,0.09)},
    uBackBox:{value:new THREE.Vector4(0,sp1.y+0.07,Math.abs(arm.x)*2.1,0.3)},
    uCrest:{value:crest()},uBack:{value:backTex},
    uSponBox:{value:new THREE.Vector4(0,sp2.y-0.035,Math.abs(arm.x)*1.35,0.125)},uSpon:{value:spon()},
    uKit:{value:0},uNeckY:{value:neck.y},uShirt:{value:lin('#000')},uSleeve:{value:lin('#000')},uCollar:{value:lin('#000')},uShorts:{value:lin('#000')},uSocks:{value:lin('#000')},uPrint:{value:lin('#fff')}};
  ch.U=U;ch.backC=back;ch.backTex=backTex;
  const upl=B('LeftUpLeg');
  root.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    const g=o.geometry,n=g.attributes.position.count,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,P=g.attributes.position;
    if(window.SHAPE!==0)reshape(o,P,si,sw,{hips,sp1,sp2,neck,knee,upl,arm},/Joint/i.test(o.name));
    const bind=new Float32Array(n*3),part=new Float32Array(n*4);
    for(let i=0;i<n;i++){
      bind[i*3]=P.getX(i);bind[i*3+1]=P.getY(i);bind[i*3+2]=P.getZ(i);
      const ws=[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)],is=[si.getX(i),si.getY(i),si.getZ(i),si.getW(i)];let best=0,bw=-1;for(let k=0;k<4;k++){if(ws[k]>bw){bw=ws[k];best=is[k]}}
      part[i*4+cat(o.skeleton.bones[best].name)]=1;
    }
    g.setAttribute('aBind',new THREE.BufferAttribute(bind,3));g.setAttribute('aPart',new THREE.BufferAttribute(part,4));
    const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.6,metalness:.08});
    m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aBind;attribute vec4 aPart;varying vec3 vBind;varying vec4 vPart;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBind=aBind;vPart=aPart;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+FRAG)
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( baseCol(), opacity );')
        .replace('#include <output_fragment>','float fr=pow(1.0-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.0,1.0),2.6);\noutgoingLight+=uRim*fr*1.5+trimCol()*1.6;if(uKit>0.5)outgoingLight+=kitCol()*0.3;\n#include <output_fragment>')};
    o.material=m;
  });
}
/* striker build: flatter hips, slimmer waist and thighs, broader chest */
const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
const band=(y,a,b,c,d)=>sm(a,b,y)*(1-sm(c,d,y));
function reshape(o,P,si,sw,J,isJ){
  const hy=J.hips.y,ky=J.knee.y,s1=J.sp1.y,s2=J.sp2.y,ny=J.neck.y,lx=Math.abs(J.upl.x),hz=J.hips.z,sx=Math.abs(J.arm.x);
  for(let i=0;i<P.count;i++){
    let x=P.getX(i),y=P.getY(i),z=P.getZ(i);
    const ws=[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)],is=[si.getX(i),si.getY(i),si.getZ(i),si.getW(i)];let best=0,bw=-1;for(let k=0;k<4;k++){if(ws[k]>bw){bw=ws[k];best=is[k]}}
    const c=cat(o.skeleton.bones[best].name);
    if(c===1||c===3)continue;
    const hipW=band(y,ky+0.12,hy-0.1,hy+0.05,hy+0.16);
    if(z<hz)z=hz+(z-hz)*(1-0.55*hipW);
    if(isJ&&c===0){const w=band(y,hy-0.2,hy-0.08,hy+0.06,hy+0.14);x*=1-0.22*w;z=hz+(z-hz)*(1-0.2*w)}
    if(c===0){
      x*=1-0.16*band(y,hy-0.2,hy-0.08,hy+0.05,hy+0.12);
      x*=1-0.1*band(y,hy,hy+0.08,s1,s2);
      if(Math.abs(x)<sx){const w=band(y,s1-0.02,s2,ny-0.02,ny+0.02);x*=1+0.13*w;if(z>hz)z=hz+(z-hz)*(1+0.12*w)}
    }
    if(c===2){const ax=Math.sign(x)*lx,w=band(y,ky+0.05,ky+0.2,hy+0.02,hy+0.1);x=ax+(x-ax)*(1-0.2*w);x-=Math.sign(x)*0.012*w;if(z>hz)z=hz+(z-hz)*(1-0.06*w)}
    P.setXYZ(i,x,y,z);
  }
  P.needsUpdate=true;o.geometry.computeVertexNormals();
}
function drawBack(ch,t){
  const c=ch.backC,g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);
  g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=t.text;g.font='900 40px "Barlow Condensed",Arial,sans-serif';g.fillText('S O L',128,34);
  g.font='900 128px "Barlow Condensed",Arial,sans-serif';if(ch.U.uKit.value>0.5){g.fillStyle='#fff';g.fillText(t.num,128,128)}else{g.strokeStyle=t.numC;g.lineWidth=9;g.strokeText(t.num,128,128)}
  ch.backTex.needsUpdate=true;
}
function setLook(ch,team,isKeeper){
  const t=isKeeper?Object.assign({},TEAMS[team],{num:'1',long:1}):TEAMS[team],U=ch.U;
  U.uRim.value=lin(t.rim);U.uTrim.value=lin(t.trim);U.uAccent.value=lin(t.accent);U.uLong.value=t.long?1:0;
  const k=!isKeeper&&t.kit;U.uKit.value=k?1:0;
  if(k){U.uShirt.value=lin(k.shirt);U.uSleeve.value=lin(k.sleeve);U.uCollar.value=lin(k.collar);U.uShorts.value=lin(k.shorts);U.uSocks.value=lin(k.socks);U.uPrint.value=lin(k.print)}
  drawBack(ch,t);ch.scale=1.83/ch.H0;ch.root.scale.setScalar(ch.scale);
}
return{TEAMS,TEAMHEX,prepare,setLook};
})();
