/* Sound effects are generated in code with Web Audio. The only download is the background music track. */
window.SFX=(()=>{
let ctx=null,master=null,crowdGain=null,muted=false,quiet=false;
/* background music: its own path to the speakers, so the quiet home-screen demo doesn't silence it */
const MUSIC='music/stadium-energy.m4a',LEVEL={menu:0.5,play:0.2};
let musicOut=null,musicGain=null,musicOn=false,level='menu',ducked=false,duckT=null,musicOff=false;
try{musicOff=localStorage.getItem('solShootMusic')==='0'}catch(e){}
const musicVol=()=>(muted||musicOff)?0:1;
function musicTarget(){return LEVEL[level]*(ducked?0.4:1)}
function setMusic(){if(musicGain)musicGain.gain.setTargetAtTime(musicTarget(),ctx.currentTime,0.25)}
function loadMusic(){
  musicOut=ctx.createGain();musicOut.gain.value=musicVol();musicOut.connect(ctx.destination);
  musicGain=ctx.createGain();musicGain.gain.value=0;musicGain.connect(musicOut);
  fetch(MUSIC).then(r=>{if(!r.ok)throw new Error('music');return r.arrayBuffer()})
    .then(b=>new Promise((ok,no)=>{const p=ctx.decodeAudioData(b,ok,no);if(p&&p.then)p.then(ok,no)}))
    .then(buf=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;s.connect(musicGain);s.start();musicOn=true;
      musicGain.gain.setValueAtTime(0,ctx.currentTime);musicGain.gain.linearRampToValueAtTime(musicTarget(),ctx.currentTime+1.5)})
    .catch(()=>{});   // no music is fine: the game plays the same without it
}
/* any first tap or key wakes sound up (phones only allow audio after the player touches the page) */
for(const ev of ['pointerdown','keydown'])document.addEventListener(ev,()=>window.SFX&&SFX.init(),{capture:true,passive:true});
/* stop everything while the tab or app is in the background */
document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend&&ctx.suspend();else ctx.resume&&ctx.resume()});
try{muted=localStorage.getItem('solShootMute')==='1'}catch(e){}
function noiseBuf(sec,brown){
  const n=ctx.sampleRate*sec,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);let last=0;
  for(let i=0;i<n;i++){const w=Math.random()*2-1;if(brown){last=(last+0.02*w)/1.02;d[i]=last*3.5}else d[i]=w}
  return b;
}
let whiteB=null,brownB=null;
function init(){
  if(ctx){if(ctx.state==='suspended')ctx.resume();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{ctx=new AC()}catch(e){return}
  master=ctx.createGain();master.gain.value=(muted||quiet)?0:0.9;
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-10;comp.knee.value=8;comp.ratio.value=4;comp.attack.value=0.004;comp.release.value=0.2;   // big moments (roar + horn + boom) stay loud without crackling
  master.connect(comp).connect(ctx.destination);
  whiteB=noiseBuf(2,false);brownB=noiseBuf(4,true);
  /* stadium crowd bed */
  const src=ctx.createBufferSource();src.buffer=brownB;src.loop=true;
  const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=520;bp.Q.value=0.6;
  const src2=ctx.createBufferSource();src2.buffer=whiteB;src2.loop=true;
  const bp2=ctx.createBiquadFilter();bp2.type='bandpass';bp2.frequency.value=1400;bp2.Q.value=0.9;const g2=ctx.createGain();g2.gain.value=0.05;
  crowdGain=ctx.createGain();crowdGain.gain.value=0.22;
  src.connect(bp).connect(crowdGain);src2.connect(bp2).connect(g2).connect(crowdGain);crowdGain.connect(master);
  src.start();src2.start();
  loadMusic();
}
const now=()=>ctx.currentTime;
function env(g,t,a,peak,d){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+d)}
function noise(type,f,q,peak,a,d,buf,sweepTo){
  if(!ctx)return;const t=now(),s=ctx.createBufferSource();s.buffer=buf||whiteB;
  const fl=ctx.createBiquadFilter();fl.type=type;fl.frequency.setValueAtTime(f,t);if(sweepTo)fl.frequency.exponentialRampToValueAtTime(sweepTo,t+a+d);fl.Q.value=q;
  const g=ctx.createGain();env(g,t,a,peak,d);s.connect(fl).connect(g).connect(master);s.start(t);s.stop(t+a+d+0.05);
}
function tone(type,f0,f1,peak,a,d,delay=0){
  if(!ctx)return;const t=now()+delay,o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+a+d);
  const g=ctx.createGain();env(g,t,a,peak,d);o.connect(g).connect(master);o.start(t);o.stop(t+a+d+0.05);
}
function swell(level,sec=0.6){if(!ctx)return;const t=now();crowdGain.gain.cancelScheduledValues(t);crowdGain.gain.setValueAtTime(crowdGain.gain.value,t);crowdGain.gain.linearRampToValueAtTime(level,t+sec)}
return{
  init,
  get muted(){return muted},
  /* 'menu' (home screen) or 'play' (in a game) */
  music(l){if(!LEVEL[l]||l===level)return;level=l;if(ctx)setMusic()},
  musicState(){return{playing:musicOn&&!!ctx&&ctx.state==='running',level,gain:musicTarget(),muted,musicOff}},
  get musicOff(){return musicOff},
  /* music on/off on its own; the sound button still silences everything */
  toggleMusic(){musicOff=!musicOff;try{localStorage.setItem('solShootMusic',musicOff?'0':'1')}catch(e){}if(musicOut)musicOut.gain.setTargetAtTime(musicVol(),now(),0.1);return musicOff},
  setQuiet(q){quiet=q;if(master)master.gain.setTargetAtTime((muted||quiet)?0:0.9,now(),0.08)},
  toggleMute(){muted=!muted;try{localStorage.setItem('solShootMute',muted?'1':'0')}catch(e){}if(master)master.gain.setTargetAtTime((muted||quiet)?0:0.9,now(),0.05);if(musicOut)musicOut.gain.setTargetAtTime(musicVol(),now(),0.1);return muted},
  whistle(){if(!ctx)return;const t=now();[0,0.18].forEach((dl,i)=>{const o=ctx.createOscillator(),lfo=ctx.createOscillator(),lg=ctx.createGain(),g=ctx.createGain();
    o.type='sine';o.frequency.value=2950;lfo.frequency.value=32;lg.gain.value=160;lfo.connect(lg).connect(o.frequency);
    const len=i?0.42:0.14;g.gain.setValueAtTime(0.0001,t+dl);g.gain.exponentialRampToValueAtTime(0.22,t+dl+0.02);g.gain.setValueAtTime(0.22,t+dl+len-0.04);g.gain.exponentialRampToValueAtTime(0.0001,t+dl+len);
    o.connect(g).connect(master);o.start(t+dl);lfo.start(t+dl);o.stop(t+dl+len+0.05);lfo.stop(t+dl+len+0.05)})},
  kick(style){const p=style==='P'?1:style==='C'?0.45:0.7;tone('sine',160,45,0.9*p,0.004,0.16);noise('lowpass',1800,0.7,0.5*p,0.002,0.06)},
  net(){noise('highpass',2200,0.5,0.35,0.01,0.45,null,900);noise('bandpass',600,1,0.25,0.01,0.3)},
  post(){[523,1187,1735,2410].forEach((f,i)=>tone('sine',f,f*0.995,0.32/(i+1),0.002,1.1-i*0.15));noise('bandpass',3000,2,0.25,0.002,0.08)},
  thud(v=0.6){tone('sine',110,55,0.6*v,0.005,0.12);noise('lowpass',700,0.8,0.35*v,0.003,0.09)},
  slap(){noise('bandpass',1500,1.2,0.55,0.002,0.07);tone('sine',220,90,0.3,0.003,0.08)},
  bounce(v){tone('sine',140,70,Math.min(0.5,v),0.003,0.08)},
  click(){tone('triangle',900,600,0.15,0.002,0.05)},
  /* heartbeat while you aim: a deep body plus a higher thump and a knock that phone speakers can play; p = pressure 0..1 */
  heart(strong,p=0.5){const v=(strong?1:0.62)*(0.4+0.6*p);tone('sine',62,40,0.55*v,0.008,0.14);tone('sine',150,68,0.5*v,0.004,0.09);noise('lowpass',420,0.9,0.3*v,0.002,0.05,brownB)},
  /* the crowd holds its breath on a kick that can decide it */
  hush(){swell(0.08,1.2)},
  /* stadium horn for your goals */
  horn(){if(!ctx)return;const t=now()+0.15,lp=ctx.createBiquadFilter(),g=ctx.createGain();lp.type='lowpass';lp.frequency.value=1900;lp.Q.value=0.7;
    g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.16,t+0.06);g.gain.setValueAtTime(0.16,t+0.85);g.gain.exponentialRampToValueAtTime(0.0001,t+1.25);lp.connect(g).connect(master);
    [233,293.7,349.2].forEach((f,i)=>{for(const d of[-6,6]){const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=d+i;o.connect(lp);o.start(t);o.stop(t+1.3)}})},
  /* the goal that wins it */
  boom(){tone('sine',72,28,0.7,0.005,1.0);noise('lowpass',320,0.7,0.6,0.005,0.7,brownB)},
  /* a new ball in the locker */
  unlock(){[523,659,784,1047].forEach((f,i)=>tone('triangle',f,f,0.24,0.005,0.32,i*0.09));tone('sine',2093,2093,0.12,0.005,0.5,0.38)},
  runUp(){swell(0.42,1.0);if(!ctx)return;ducked=true;setMusic();clearTimeout(duckT);duckT=setTimeout(()=>{ducked=false;setMusic()},3800)},
  calm(){swell(0.22,1.6)},
  roar(){swell(0.85,0.25);noise('bandpass',700,0.5,0.55,0.15,2.6,brownB,500);noise('bandpass',1800,0.7,0.2,0.2,2.2);setTimeout(()=>swell(0.3,2.5),900)},
  cheer(){swell(0.6,0.25);noise('bandpass',900,0.6,0.35,0.12,1.6,brownB);setTimeout(()=>swell(0.26,2),700)},
  ooh(){swell(0.5,0.2);noise('bandpass',650,3,0.45,0.15,1.3,brownB,320);setTimeout(()=>swell(0.24,2),600)}
};
})();
