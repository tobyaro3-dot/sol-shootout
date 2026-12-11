/* Player avatars: original soccer silhouettes in Sol colors. id 0-7; null shows the Sol crest.
   The server only accepts ids 0..7 (lib/players.mjs AVATARS), so adding one means updating both. */
(function(){
const SAND='#ECE5DD',SOL='#E5DA1A',SEA='#7ECAC9';
const BG=['#123247','#0F3B45','#123247','#0F3B45','#123247','#0F3B45','#123247','#0F3B45'];
const limbs=d=>`<path d="${d}" fill="none" stroke="${SAND}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const head=(x,y)=>`<circle cx="${x}" cy="${y}" r="5.2" fill="${SAND}"/>`;
const ball=(x,y,r=4.6)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${SOL}"/>`;
const FIG=[
  /* striker: mid-kick */
  head(30,14)+limbs('M30 20 L27 34 M29 24 L20 29 M29 24 L39 21 M27 34 L24 46 L22 55 M27 34 L36 42 L45 40')+ball(50,42),
  /* keeper: full-stretch dive */
  head(16,23)+limbs('M21 29 L36 35 M22 31 L9 32 M23 33 L11 38 M36 35 L46 39 L56 37 M36 35 L46 44 L54 49')+ball(5,31),
  /* header: rising to meet it */
  ball(32,8)+head(32,19)+limbs('M32 25 L32 38 M32 28 L22 23 M32 28 L42 23 M32 38 L26 47 L28 55 M32 38 L39 46 L36 54'),
  /* bicycle kick: upside down */
  head(22,45)+limbs('M27 40 L34 29 M29 38 L35 51 M31 36 L44 42 M34 29 L30 17 L35 8 M34 29 L44 22 L48 12')+ball(53,7),
  /* celebration: arms up */
  head(32,14)+limbs('M32 20 L32 37 M32 23 L20 11 M32 23 L44 11 M32 37 L26 53 M32 37 L38 53'),
  /* knee slide */
  head(30,22)+limbs('M30 28 L33 41 M31 32 L18 26 M31 32 L46 26 M33 41 L24 47 L13 49 M33 41 L44 47 L54 49'),
  /* dribbler: ball at the feet */
  head(25,14)+limbs('M26 20 L31 34 M28 24 L19 31 M28 24 L38 27 M31 34 L25 44 L21 53 M31 34 L38 43 L42 51')+ball(49,52),
  /* Sol sun with a ball at its heart */
  Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a);return`<path d="M${(32+15*c).toFixed(1)} ${(32+15*s).toFixed(1)} L${(32+23*c).toFixed(1)} ${(32+23*s).toFixed(1)}" stroke="${SOL}" stroke-width="3.6" stroke-linecap="round"/>`}).join('')
    +`<circle cx="32" cy="32" r="11" fill="${SAND}"/><path d="M32 26.5 L37.2 30.3 L35.2 36.4 L28.8 36.4 L26.8 30.3 Z" fill="#09202D"/>`,
];
const NAMES=['Striker','Keeper','Header','Bicycle kick','Celebration','Knee slide','Dribbler','Sol sun'];
/* one avatar as an SVG string; null gives the Sol crest image */
function html(i,size=40){
  if(!Number.isInteger(i)||i<0||i>=FIG.length)return`<img class="av" src="crest.png" alt="" width="${size}" height="${size}" style="width:${size}px;height:${size}px;object-fit:contain">`;
  return`<svg class="av" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="${BG[i]}" stroke="${SEA}" stroke-opacity=".45" stroke-width="1.5"/>${FIG[i]}</svg>`;
}
window.Avatars={count:FIG.length,names:NAMES,html};
})();
