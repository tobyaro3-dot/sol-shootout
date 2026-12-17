/* The live crowd behind the goal: mannequin fans like the players, drawn as pre-rendered cards, a blue end and a yellow end,
   reacting to each kick, plus small Sol sun tifos. The reaction rules are plain functions so tests can use them. */
(function (root) {
'use strict';
// fanTeam: 0 blue, 1 yellow, -1 neutral. A fan cheers when their team scores or the other team misses.
function feel(fanTeam, shooter, goal) {
  if (fanTeam < 0) return goal ? 'cheer' : 'groan';
  return (fanTeam === shooter) === goal ? 'cheer' : 'groan';
}
// who is shooting: the turn's team, except solo Target and Woodwork, which are the Sol (yellow) side
// what a fan does right now: nothing, or cheer/groan for this kick (everyone cheers a target or woodwork hit)
function kindFor(mood, fanTeam) { if (!mood.on) return 'idle'; return mood.all ? 'cheer' : feel(fanTeam, mood.shooter, mood.goal); }
function shooterTeam(mode, turn, woodPvp) {
  if (mode === 'target' || (mode === 'wood' && !woodPvp)) return 1;
  return turn;
}

function create(scene, opts) {
  const T3 = root.THREE, slow = opts.reduce ? 0.35 : 1;
  let light = false;
  const TILT = 0.62, BASE = { y: 1.9, z: -9.8 };
  // the game outputs sRGB with film tone mapping, so colours are converted to linear first, or they come out pale
  const lin = hex => new T3.Color(hex).convertSRGBToLinear();
  const lam = c => new T3.MeshLambertMaterial({ color: lin(c) });
  // the concrete steps under the fans
  // a packed crowd painted on the steps behind the moving fans: fills the gaps at no cost, blue end left, yellow end right
  const fillC = document.createElement('canvas'); fillC.width = 2048; fillC.height = 560;
  { const g = fillC.getContext('2d'), W = fillC.width, H = fillC.height;
    g.fillStyle = '#0a1d29'; g.fillRect(0, 0, W, H);
    for (let r = 0; r < 40; r++) for (let c = 0; c < 260; c++) {
      const x = c * W / 260 + (r % 2) * 4 + Math.random() * 3, y = r * H / 40 + 4, u = (x / W - 0.5) * 110;
      const yel = Math.random() < 1 / (1 + Math.exp(-u / 5)), pal = Math.random() < 0.08 ? ['#ECE5DD', '#7ECAC9'] : yel ? ['#E5DA1A', '#c9bf10'] : ['#2f7bff', '#1c5fd9'];
      g.globalAlpha = 0.5 + Math.random() * 0.3;
      g.fillStyle = pal[(Math.random() * 2) | 0]; g.fillRect(x - 3, y + 5, 7, 7);
      g.fillStyle = '#b9bec4'; g.beginPath(); g.arc(x + 0.5, y + 2.5, 2.6, 0, 7); g.fill();
    }
    g.globalAlpha = 1; }
  const fillT = new T3.CanvasTexture(fillC); fillT.encoding = T3.sRGBEncoding; fillT.anisotropy = 4;
  const steps = new T3.Mesh(new T3.PlaneGeometry(110, 30), new T3.MeshBasicMaterial({ map: fillT, color: lin(0x6e747a) }));   // darker than the fans in front, so they stand out
  steps.rotation.x = -(Math.PI / 2 - TILT);
  steps.position.set(0, BASE.y + 15 * Math.sin(TILT) - 0.6 * Math.cos(TILT), BASE.z - 15 * Math.cos(TILT) - 0.6 * Math.sin(TILT));
  scene.add(steps);

  // fans are "cards": each pose and look is rendered once, smooth and shaded, into one sheet; the stand shows flat cards
  const R = opts.renderer;
  const POSE = ['rest', 'clapA', 'clapB', 'upA', 'upB', 'pumpA', 'pumpB', 'aboveA', 'aboveB', 'head', 'face', 'throw', 'hips'];
  const LOOKS = [[0x2f7bff, null], [0x2f7bff, 0x2f7bff], [0x1c5fd9, null], [0xE5DA1A, null], [0xE5DA1A, 0xE5DA1A], [0xf2ea6a, null], [0xECE5DD, null], [0x7ECAC9, null]];
  const CW = 128, CH = 208, AW = 2048, AH = 2048, LIMB = 0.27;
  const rt = new T3.WebGLRenderTarget(AW, AH, { samples: 4 });
  rt.texture.generateMipmaps = true; rt.texture.minFilter = T3.LinearMipmapLinearFilter; rt.texture.magFilter = T3.LinearFilter;
  rt.texture.anisotropy = R.capabilities.getMaxAnisotropy();
  function bake() {
    const studio = new T3.Scene();
    studio.add(new T3.HemisphereLight(0xffffff, 0x223344, 0.75));
    const key = new T3.DirectionalLight(0xffffff, 0.95); key.position.set(-1.2, 2, 3); studio.add(key);
    const rim = new T3.DirectionalLight(0xbfe8ff, 0.5); rim.position.set(1.5, 1.5, -2); studio.add(rim);
    const cam = new T3.OrthographicCamera(-0.62, 0.62, 2.0, 0, 0.1, 10); cam.position.set(0, 0, 3); cam.lookAt(0, 0, 0);
    const grey = new T3.MeshStandardMaterial({ color: lin(0xc9ced4), roughness: 0.35, metalness: 0.1 });
    const shirt = new T3.MeshStandardMaterial({ roughness: 0.5 }), scarfM = new T3.MeshStandardMaterial({ roughness: 0.7 });
    const legs = new T3.MeshStandardMaterial({ color: lin(0x0e2f40), roughness: 0.6 });
    const V = (x, y, z) => new T3.Vector3(x, y, z), rig = new T3.Group(); studio.add(rig);
    const torso = new T3.Mesh(new T3.CapsuleGeometry(0.21, 0.36, 8, 24), shirt); torso.position.y = 0.42; rig.add(torso);
    const neck = new T3.Mesh(new T3.CylinderGeometry(0.06, 0.07, 0.12, 16), grey); rig.add(neck);
    const head = new T3.Mesh(new T3.SphereGeometry(0.15, 32, 24), grey); head.scale.set(0.92, 1.08, 0.95); rig.add(head);
    const scarf = new T3.Mesh(new T3.TorusGeometry(0.15, 0.045, 10, 28), scarfM); scarf.rotation.x = Math.PI / 2; rig.add(scarf);
    const hips = new T3.Mesh(new T3.CapsuleGeometry(0.2, 0.06, 6, 20), legs); hips.position.y = 0.12; rig.add(hips);
    const lg = new T3.CapsuleGeometry(0.068, LIMB - 0.06, 8, 16); lg.translate(0, -LIMB / 2, 0);
    const arms = [0, 1, 2, 3].map(i => { const m = new T3.Mesh(lg, i < 2 ? shirt : grey); rig.add(m); return m; });
    const hands = [0, 1].map(() => { const m = new T3.Mesh(new T3.SphereGeometry(0.075, 16, 12), grey); rig.add(m); return m; });
    const down = V(0, -1, 0), seg = V(0, 0, 0);
    const bone = (m, a, b) => { m.position.copy(a); seg.subVectors(b, a).normalize(); m.quaternion.setFromUnitVectors(down, seg); };
    function reach(k, S, H, P) {         // two-bone arm from shoulder S to hand H, elbow pushed toward P
      const d = H.clone().sub(S); let L = d.length(); const lim = 2 * LIMB * 0.999; if (L > lim) { d.multiplyScalar(lim / L); L = lim; }
      const u = d.clone().normalize(), a = L / 2, h = Math.sqrt(Math.max(0, LIMB * LIMB - a * a));
      const p = P.clone().sub(u.clone().multiplyScalar(P.dot(u))).normalize();
      const E = S.clone().add(u.clone().multiplyScalar(a)).add(p.multiplyScalar(h)), Hh = S.clone().add(d);
      bone(arms[k], S, E); bone(arms[k + 2], E, Hh); hands[k].position.copy(Hh);
    }
    const HANDS = {   // hand target and elbow pole per side s
      rest: s => [V(s * 0.31, 0.2, 0.04), V(s, -0.3, 0.4)],
      clapA: s => [V(s * 0.11, 0.66, 0.24), V(s, -1, 0.2)], clapB: s => [V(s * 0.04, 0.68, 0.26), V(s, -1, 0.2)],
      upA: s => [V(s * 0.4, 1.48, 0.02), V(s, -0.2, 0.3)], upB: s => [V(s * 0.3, 1.5, 0.05), V(s, -0.2, 0.3)],
      pumpA: s => s > 0 ? [V(0.16, 1.32, 0.12), V(1, -0.4, 0.5)] : [V(-0.22, 0.62, 0.22), V(-1, -1, 0)],
      pumpB: s => s > 0 ? [V(0.18, 1.48, 0.08), V(1, -0.4, 0.5)] : [V(-0.22, 0.6, 0.22), V(-1, -1, 0)],
      aboveA: s => [V(s * 0.08, 1.42, 0.05), V(s, 0.2, 0.2)], aboveB: s => [V(s * 0.03, 1.44, 0.06), V(s, 0.2, 0.2)],
      head: s => [V(s * 0.07, 1.07, -0.02), V(s, 0.8, 0.1)], face: s => [V(s * 0.05, 0.95, 0.17), V(s, -1, 0.4)],
      throw: s => [V(s * 0.36, 0.16, 0.12), V(s, 0.1, -0.3)], hips: s => [V(s * 0.21, 0.47, 0.0), V(s, 0.2, -0.4)],
    };
    const BODY = { head: [0.12, 0.25], face: [0.1, 0.45], throw: [0.25, 0.5], hips: [0.08, 0.1], upA: [-0.08, -0.1], upB: [-0.08, -0.1] };
    const keepC = R.getClearColor(new T3.Color()), keepA = R.getClearAlpha(), keepT = R.getRenderTarget();
    R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); rt.scissorTest = true;
    LOOKS.forEach(([sh, sc], r) => {
      shirt.color.copy(lin(sh)); scarf.visible = sc != null; if (sc != null) scarfM.color.copy(lin(sc));
      POSE.forEach((pn, c) => {
        const [lean, nod] = BODY[pn] || [0, 0], z = k => k * Math.sin(lean) * 0.6;
        torso.rotation.x = lean; head.position.set(0, 0.97 * Math.cos(lean), z(0.97)); head.rotation.x = lean + nod;
        neck.position.set(0, 0.84, z(0.84) * 0.8); scarf.position.set(0, 0.79, z(0.79) * 0.8);
        for (const s of [-1, 1]) { const [H, P] = HANDS[pn](s); reach(s > 0 ? 1 : 0, V(s * 0.26, 0.72, z(0.72) * 0.8), H, P); }
        rt.viewport.set(c * CW, r * CH, CW, CH); rt.scissor.set(c * CW, r * CH, CW, CH);
        R.setRenderTarget(rt);             // a cell only takes effect when the target is set again
        R.render(studio, cam);
      });
    });
    rt.scissorTest = false; R.setRenderTarget(keepT); R.setClearColor(keepC, keepA);
    studio.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  }
  bake();
  // mini tifos: [x, row] of each Sol sun banner held up in the stand
  const TIFOS = [[-17, 5], [-7, 9], [7, 5], [17, 9], [0, 14]];
  const fans = [];
  const rowGap = 0.95, colGap = 0.72, span = 44;
  for (let r = 0; r < 22; r += rowGap) {
    for (let x = -span; x <= span; x += colGap) {
      if (TIFOS.some(([tx, tr]) => Math.abs(x - tx) < 1.1 && Math.abs(r - tr) < 1.2)) continue;   // the fans holding up a tifo
      const ultras = Math.abs(x) < 14 && r < 12;
      if (!ultras && Math.random() < 0.14) continue;             // some empty seats
      const team = Math.random() < 0.08 ? -1 : (Math.random() < 1 / (1 + Math.exp(-x / 5)) ? 1 : 0);
      const stand = ultras || Math.random() < 0.25;
      fans.push({
        x: x + (Math.random() - 0.5) * 0.25, z: BASE.z - r * Math.cos(TILT),
        y: BASE.y + r * Math.sin(TILT) - (stand ? 0 : 0.3),
        s: (Math.random() < 0.3 ? 0.78 : 0.95 + Math.random() * 0.1) * 0.56,     // cards are 2 m tall at scale 1
        ph: Math.random() * 6.28, lag: Math.random() * 0.35 + Math.abs(x) * 0.006,
        e: (ultras ? 1.25 : Math.abs(x) < 20 ? 0.95 : 0.6) * (0.75 + Math.random() * 0.4),
        clap: Math.random() < (ultras ? 0.6 : 0.3),
        miss: (Math.random() * 4) | 0, win: (Math.random() * 3) | 0,
        team, look: team === 0 ? (Math.random() < (ultras ? 0.6 : 0.15) ? 1 : Math.random() < 0.75 ? 0 : 2) : team === 1 ? (Math.random() < (ultras ? 0.6 : 0.15) ? 4 : Math.random() < 0.75 ? 3 : 5) : (Math.random() < 0.5 ? 6 : 7),
      });
    }
  }
  // shuffled, so a lighter crowd can just show the first part of the list and still look spread out
  for (let i = fans.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [fans[i], fans[j]] = [fans[j], fans[i]]; }
  const n = fans.length;
  let shown = n;
  const cardGeo = new T3.PlaneGeometry(1.24, 2.0); cardGeo.translate(0, 1.0, 0);
  const cellAttr = new T3.InstancedBufferAttribute(new Float32Array(n * 2), 2); cellAttr.setUsage(T3.DynamicDrawUsage); cardGeo.setAttribute('aCell', cellAttr);
  const cardMat = new T3.MeshBasicMaterial({ map: rt.texture, alphaTest: 0.5 });
  cardMat.onBeforeCompile = sh => {
    sh.uniforms.uCell = { value: new T3.Vector2(CW / AW, CH / AH) };
    sh.vertexShader = 'attribute vec2 aCell;\nuniform vec2 uCell;\n' + sh.vertexShader.replace('#include <uv_vertex>', 'vUv = (uv + aCell) * uCell;');
  };
  const cards = new T3.InstancedMesh(cardGeo, cardMat, n);
  cards.instanceMatrix.setUsage(T3.DynamicDrawUsage); cards.frustumCulled = false; scene.add(cards);

  // flags: blue at the blue end, yellow at the yellow end
  function flagTex(a, b) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = a; g.fillRect(0, 0, 128, 64); g.fillStyle = b; g.fillRect(0, 21, 128, 22);
    g.fillStyle = a; g.font = '900 26px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SOL', 64, 33);
    const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; return t;
  }
  const flagY = flagTex('#E5DA1A', '#09202D'), flagB = flagTex('#2f7bff', '#ffffff'), flags = [];
  [-22, -15, 15, 22].forEach((x, k) => {
    const r = 5 + (k % 2) * 4, g = new T3.PlaneGeometry(2.2, 1.1, 8, 1); g.translate(1.1, 0, 0);
    const mesh = new T3.Mesh(g, new T3.MeshLambertMaterial({ map: x > 0 ? flagY : flagB, side: T3.DoubleSide }));
    mesh.position.set(x, BASE.y + r * Math.sin(TILT) + 2.2, BASE.z - r * Math.cos(TILT)); scene.add(mesh);
    flags.push({ mesh, base: g.attributes.position.array.slice(), ph: Math.random() * 6, team: x > 0 ? 1 : 0 });
  });

  // mini tifos: the Sol sun on navy, no text. The sun is drawn once the avatars script has loaded.
  const tifoC = document.createElement('canvas'); tifoC.width = tifoC.height = 256;
  const tifoT = new T3.CanvasTexture(tifoC); tifoT.encoding = T3.sRGBEncoding;
  const tifoM = new T3.MeshBasicMaterial({ map: tifoT, side: T3.DoubleSide });
  const tifos = TIFOS.map(([x, r], k) => {
    const g = new T3.PlaneGeometry(2.2, 2.2, 6, 6), mesh = new T3.Mesh(g, tifoM);
    mesh.rotation.x = -(Math.PI / 2 - TILT) + Math.PI / 2 - 0.35;        // leaning back with the stand, held up
    const at = { y: BASE.y + r * Math.sin(TILT) + 1.5, z: BASE.z - r * Math.cos(TILT) + 0.3 };
    mesh.position.set(x, at.y, at.z); scene.add(mesh);
    return { mesh, at, base: g.attributes.position.array.slice(), ph: k * 1.3 };
  });
  let tifoDrawn = false;
  function drawTifo() {
    const g = tifoC.getContext('2d'), W = tifoC.width;
    g.fillStyle = '#09202D'; g.fillRect(0, 0, W, W);
    const figs = root.Avatars && root.Avatars.figs, sun = figs && figs[7];
    if (sun) { const S = W / 64 * 1.18; g.save(); g.translate(W / 2 - 32 * S, W / 2 - 32 * S); g.scale(S, S); g.fillStyle = '#E5DA1A'; for (const m of sun.matchAll(/d="([^"]+)"/g)) g.fill(new Path2D(m[1])); g.restore(); }
    tifoT.needsUpdate = true; tifoDrawn = !!sun;
  }

  const WIN = [['upA', 'upB'], ['pumpA', 'pumpB'], ['aboveA', 'aboveB']], MISS = ['head', 'face', 'throw', 'hips'];
  const PI = POSE.reduce((o, p, i) => (o[p] = i, o), {}), dummy = new T3.Object3D();
  const mood = { on: false, all: false, t: 0, shooter: 1, goal: true };
  let clock = 0, frame = 0, tifoLift = 0;
  function react(shooter, goal) { Object.assign(mood, { on: true, all: false, t: 0, shooter, goal }); }
  function cheer() { Object.assign(mood, { on: true, all: true, t: 0, shooter: 1, goal: true }); }

  function update(dt) {
    dt *= slow; clock += dt; frame++;
    if (!tifoDrawn && root.Avatars) drawTifo();
    if (mood.on) { mood.t += dt; if (mood.t > 3.6) mood.on = false; }
    const T = clock;
    // the tifos ripple, and go up higher for a goal
    const want = mood.on && mood.goal && mood.t < 3 ? 0.7 : 0; tifoLift += (want - tifoLift) * Math.min(1, dt * 3);
    tifos.forEach(tf => {
      const a = tf.mesh.geometry.attributes.position.array;
      for (let j = 0; j < a.length; j += 3) a[j + 2] = tf.base[j + 2] + Math.sin(T * 2 + tf.ph + tf.base[j] * 1.4 + tf.base[j + 1]) * 0.07;
      tf.mesh.geometry.attributes.position.needsUpdate = true; tf.mesh.position.y = tf.at.y + tifoLift + Math.sin(T * 1.3 + tf.ph) * 0.05;
    });
    flags.forEach(fl => {
      const boost = kindFor(mood, fl.team) === 'cheer' ? 2.2 : 1, a = fl.mesh.geometry.attributes.position.array;
      for (let j = 0; j < a.length; j += 3) { const u = fl.base[j] / 2.2; a[j + 2] = fl.base[j + 2] + Math.sin(T * 4 * boost + u * 4 + fl.ph) * 0.18 * u; a[j + 1] = fl.base[j + 1] + Math.sin(T * 3 + u * 3 + fl.ph) * 0.05 * u; }
      fl.mesh.geometry.attributes.position.needsUpdate = true;
    });
    // each card picks its pose cell; cheering fans flip between two frames and bounce
    if (light && frame % 2) return;
    const ca = cellAttr.array;
    for (let i = 0; i < shown; i++) {
      const f = fans[i], t = Math.max(0, mood.t - f.lag), kind = mood.on && t > 0 ? kindFor(mood, f.team) : 'idle';
      const live = kind !== 'idle' && t < (kind === 'cheer' ? 2.8 : 2.2);
      let p = 'rest', jump = 0, tilt = 0;
      if (live && kind === 'cheer') { const w = WIN[f.win]; p = w[Math.floor(t * 5 + f.ph) & 1]; jump = Math.max(0, Math.sin(t * 9 + f.ph)) * 0.26 * f.e; }
      else if (live) { p = MISS[f.miss]; if (p === 'head' || p === 'hips') tilt = Math.sin(t * 10 + f.ph) * 0.08 * Math.max(0, 1 - t / 1.4); }
      else if (f.clap) p = (Math.floor(T * 4 + f.ph) & 1) ? 'clapA' : 'clapB';
      ca[i * 2] = PI[p]; ca[i * 2 + 1] = f.look;
      dummy.position.set(f.x, f.y + jump + Math.sin(T * 1.6 + f.ph) * 0.015, f.z); dummy.rotation.set(0, 0, tilt); dummy.scale.setScalar(f.s); dummy.updateMatrix();
      cards.setMatrixAt(i, dummy.matrix);
    }
    cellAttr.needsUpdate = true; cards.instanceMatrix.needsUpdate = true;
  }
  // older or slower phones: show about half the crowd and move it every other frame during reactions
  function setLight(on) { light = !!on; shown = light ? Math.round(n * 0.5) : n; cards.count = shown; }
  update(0);
  return { react, cheer, update, setLight, count: n, shown: () => shown };
}

const api = { feel, kindFor, shooterTeam, create };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Crowd = api;
})(typeof window !== 'undefined' ? window : globalThis);
