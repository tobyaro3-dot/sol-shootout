/* The live crowd behind the goal: mannequin fans like the players, a blue end and a yellow end,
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

  // fans: torso, head, and each arm as an upper arm + forearm
  const LIMB = 0.27;
  const torso = new T3.CapsuleGeometry(0.21, 0.36, 3, 9);           // fair detail: fans are far away torso.translate(0, 0.42, 0);
  const head = new T3.SphereGeometry(0.15, 10, 8); head.scale(0.92, 1.08, 0.95);
  const limb = new T3.CapsuleGeometry(0.07, LIMB - 0.06, 2, 6); limb.translate(0, -LIMB / 2, 0);
  const scarf = new T3.BoxGeometry(0.5, 0.09, 0.32);
  const greyM = new T3.MeshStandardMaterial({ color: lin(0xc9ced4), roughness: 0.35, metalness: 0.1, emissive: lin(0x2a2e33) });
  const shirtM = new T3.MeshStandardMaterial({ roughness: 0.45, emissive: lin(0x1a1a1a) }), scarfM = new T3.MeshStandardMaterial({ roughness: 0.7 });
  const BLUE = [0x2f7bff, 0x2f7bff, 0x1c5fd9], YEL = [0xE5DA1A, 0xE5DA1A, 0xf2ea6a], NEU = [0xECE5DD, 0x7ECAC9];
  const pick = a => a[(Math.random() * a.length) | 0];
  // mini tifos: [x, row] of each Sol sun banner held up in the stand
  const TIFOS = [[-17, 5], [-7, 9], [7, 5], [17, 9], [0, 14]];
  const fans = [];
  const rowGap = 1.0, colGap = 0.92, span = 40;
  for (let r = 0; r < 22; r += rowGap) {
    for (let x = -span; x <= span; x += colGap) {
      if (TIFOS.some(([tx, tr]) => Math.abs(x - tx) < 1.1 && Math.abs(r - tr) < 1.2)) continue;   // the fans holding up a tifo
      const ultras = Math.abs(x) < 14 && r < 12;
      if (!ultras && Math.random() < 0.14) continue;             // some empty seats
      const team = Math.random() < 0.08 ? -1 : (Math.random() < 1 / (1 + Math.exp(-x / 5)) ? 1 : 0);
      const stand = ultras || Math.random() < 0.25;
      fans.push({
        x: x + (Math.random() - 0.5) * 0.25, z: BASE.z - r * Math.cos(TILT),
        y: BASE.y + r * Math.sin(TILT) - (stand ? 0 : 0.32),
        s: Math.random() < 0.3 ? 0.74 + Math.random() * 0.08 : 0.92 + Math.random() * 0.14,
        ph: Math.random() * 6.28, lag: Math.random() * 0.35 + Math.abs(x) * 0.006,
        e: (ultras ? 1.25 : Math.abs(x) < 20 ? 0.95 : 0.6) * (0.75 + Math.random() * 0.4),
        clap: Math.random() < (ultras ? 0.6 : 0.3), scarf: team >= 0 && Math.random() < (ultras ? 0.6 : 0.15),
        miss: (Math.random() * 4) | 0, win: (Math.random() * 3) | 0,
        team, shirt: team === 1 ? pick(YEL) : team === 0 ? pick(BLUE) : pick(NEU),
      });
    }
  }
  // shuffled, so a lighter crowd can just show the first part of the list and still look spread out
  for (let i = fans.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [fans[i], fans[j]] = [fans[j], fans[i]]; }
  const n = fans.length, nScarf = fans.filter(f => f.scarf).length, col = new T3.Color();
  let shown = n;
  const M = [new T3.InstancedMesh(torso, shirtM, n), new T3.InstancedMesh(head, greyM, n), new T3.InstancedMesh(limb, shirtM, n * 2),
             new T3.InstancedMesh(limb, greyM, n * 2), new T3.InstancedMesh(scarf, scarfM, Math.max(1, nScarf))];
  let sc = 0;
  fans.forEach((f, i) => {
    col.setHex(f.shirt).convertSRGBToLinear(); M[0].setColorAt(i, col); M[2].setColorAt(2 * i, col); M[2].setColorAt(2 * i + 1, col);
    if (f.scarf) M[4].setColorAt(sc++, col.setHex(f.team ? 0xE5DA1A : 0x2f7bff).convertSRGBToLinear());
  });
  M[4].count = nScarf;
  M.forEach(m => { m.instanceMatrix.setUsage(T3.DynamicDrawUsage); m.frustumCulled = false; scene.add(m); });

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

  // poses: hand target [x, y, z toward the pitch] and the elbow's pole, for side -1 left / +1 right
  const POSES = {
    rest: s => [[s * 0.31, 0.2, 0.04], [s, -0.3, 0.4]],
    clap: (s, p) => [[s * (0.05 + 0.06 * p), 0.66, 0.24], [s, -1, 0.2]],
    up: (s, p) => [[s * (0.38 + 0.06 * p), 1.48, 0.02], [s, -0.2, 0.3]],
    pump: (s, p) => s > 0 ? [[0.16, 1.3 + 0.18 * p, 0.12], [1, -0.4, 0.5]] : [[-0.22, 0.62, 0.22], [-1, -1, 0]],
    above: (s, p) => [[s * (0.03 + 0.05 * p), 1.42, 0.05], [s, 0.2, 0.2]],
    head: s => [[s * 0.07, 1.07, -0.02], [s, 0.8, 0.1]],
    face: s => [[s * 0.05, 0.93, 0.17], [s, -1, 0.4]],
    throw: s => [[s * 0.34, 0.2, 0.12], [s, 0.1, -0.3]],
    hips: s => [[s * 0.21, 0.47, 0.0], [s, 0.2, -0.4]],
  };
  const MISS = ['head', 'face', 'throw', 'hips'], WIN = ['up', 'pump', 'above'];
  const lerp = (a, b, k) => a + (b - a) * k, easeOut = u => 1 - (1 - u) ** 3, smooth = u => u * u * (3 - 2 * u);
  const dummy = new T3.Object3D(), q = new T3.Quaternion(), down = new T3.Vector3(0, -1, 0), seg = new T3.Vector3(), eul = new T3.Euler();
  function put(m, i, x, y, z, rx, ry, rz, s) { dummy.position.set(x, y, z); dummy.quaternion.setFromEuler(eul.set(rx, ry, rz)); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }
  function bone(m, i, ax, ay, az, bx, by, bz, s) {
    seg.set(bx - ax, by - ay, bz - az).normalize(); q.setFromUnitVectors(down, seg);
    dummy.position.set(ax, ay, az); dummy.quaternion.copy(q); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
  }
  // two-bone reach from shoulder S toward hand H, elbow pushed toward the pole
  function arm(i, side, Sx, Sy, Sz, Hx, Hy, Hz, P, s) {
    const L = LIMB * s; let dx = Hx - Sx, dy = Hy - Sy, dz = Hz - Sz, d = Math.hypot(dx, dy, dz) || 1e-6;
    const lim = 2 * L * 0.999; if (d > lim) { const k = lim / d; dx *= k; dy *= k; dz *= k; d = lim; }
    const ux = dx / d, uy = dy / d, uz = dz / d, a = d / 2, h = Math.sqrt(Math.max(0, L * L - a * a));
    let px = P[0], py = P[1], pz = P[2]; const dp = px * ux + py * uy + pz * uz; px -= dp * ux; py -= dp * uy; pz -= dp * uz;
    const pl = Math.hypot(px, py, pz) || 1, ex = Sx + ux * a + px / pl * h, ey = Sy + uy * a + py / pl * h, ez = Sz + uz * a + pz / pl * h;
    const j = 2 * i + (side > 0 ? 1 : 0);
    bone(M[2], j, Sx, Sy, Sz, ex, ey, ez, s); bone(M[3], j, ex, ey, ez, Sx + dx, Sy + dy, Sz + dz, s);
  }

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
    // between kicks the motion is slow, so each fan moves every third frame (a third of the crowd per frame);
    // during a reaction everyone moves every frame (every other frame on older phones)
    const busy = mood.on;
    if (busy && light && frame % 2) return;
    let si = 0;
    for (let i = 0; i < shown; i++) {
      const f = fans[i];
      if (f.scarf) si++;
      if (!busy && (i + frame) % 3) continue;
      const t = Math.max(0, mood.t - f.lag), kind = kindFor(mood, f.team), s = f.s;
      const hold = kind === 'cheer' ? 2.2 : 1.6, k = kind === 'idle' ? 0 : easeOut(Math.min(1, t / 0.28)) * (t < hold ? 1 : 1 - smooth(Math.min(1, (t - hold) / 1.1)));
      const pulse = Math.max(0, Math.sin(T * 7 + f.ph)), beat = Math.sin(t * 9 + f.ph), idle = f.clap ? 'clap' : 'rest';
      let jump = 0, lean = 0, nod = 0, shake = 0, target = null, tp = 0;
      const sway = Math.sin(T * 1.6 + f.ph) * 0.05;
      if (kind === 'cheer') { target = WIN[f.win]; tp = beat; jump = Math.max(0, beat) * 0.28 * f.e * k; lean = -0.1 * k; }
      else if (kind === 'groan') {
        target = MISS[f.miss]; lean = (target === 'throw' ? 0.32 : 0.14) * k; nod = (target === 'face' || target === 'throw' ? 0.45 : 0.2) * k;
        if (target === 'hips' || target === 'head') shake = Math.sin(t * 11 + f.ph) * 0.35 * k * Math.max(0, 1 - t / 1.6);
        jump = (target === 'throw' ? -0.1 : -0.04) * k;
      }
      const y = f.y + jump, x = f.x + sway * 0.3 * s, cl = Math.cos(lean), sl = Math.sin(lean);
      put(M[0], i, f.x, y, f.z, lean, 0, sway, s);
      put(M[1], i, x + sway * 0.6 * s, y + 0.95 * s * cl, f.z + 0.95 * s * sl, lean + nod, shake, 0, s);
      for (let side = -1; side <= 1; side += 2) {
        let [H, P] = POSES[idle](side, pulse);
        if (target) { const [H2, P2] = POSES[target](side, tp); H = H.map((v, j) => lerp(v, H2[j], k)); P = P.map((v, j) => lerp(v, P2[j], k)); }
        arm(i, side, x + side * 0.26 * s, y + 0.72 * s * cl, f.z + 0.72 * s * sl, x + H[0] * s, y + H[1] * s, f.z + H[2] * s + sl * 0.6 * s, P, s);
      }
      if (f.scarf) put(M[4], si - 1, f.x, y + 0.78 * s * cl, f.z + 0.78 * s * sl, lean, 0, sway, s);
    }
    M.forEach(m => { m.instanceMatrix.needsUpdate = true; });
  }
  // older or slower phones: show about half the crowd and move it every other frame during reactions
  function setLight(on) {
    light = !!on; shown = light ? Math.round(n * 0.5) : n;
    M[0].count = M[1].count = shown; M[2].count = M[3].count = shown * 2;
    M[4].count = fans.slice(0, shown).filter(f => f.scarf).length;
  }
  update(0);
  return { react, cheer, update, setLight, count: n, shown: () => shown };
}

const api = { feel, kindFor, shooterTeam, create };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Crowd = api;
})(typeof window !== 'undefined' ? window : globalThis);
