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
