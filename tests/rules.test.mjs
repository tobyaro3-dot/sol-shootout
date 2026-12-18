import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('../rules.js');

test('makeShot classes match the game', () => {
  assert.equal(R.makeShot(4.0, .5).q, 'miss');
  assert.equal(R.makeShot(3.7, .5).q, 'post');
  assert.equal(R.makeShot(1.5, .9).q, 'over');
  assert.equal(R.makeShot(0.2, .2).q, 'panenka');
  assert.equal(R.makeShot(3.1, .7).q, 'bins');
  assert.deepEqual(R.makeShot(-2, .3), {d:'L', q:'normal', band:'mid', T:{x:-2, y:0.2+.3*2.75}});
});
test('outcome', () => {
  assert.equal(R.outcome(R.makeShot(-2.3,.36), {x:-2.2,y:1.2}).goal, false);
  assert.equal(R.outcome(R.makeShot(-2.3,.36), {x:2.2,y:1.2}).goal, true);
  assert.equal(R.outcome(R.makeShot(0.2,.2), {x:0,y:1}).goal, false);
  assert.equal(R.outcome(R.makeShot(0.2,.2), {x:2,y:1}).goal, true);
});
test('penWinner', () => {
  assert.equal(R.penWinner([true,true,true],[false,false,false]), 0);
  assert.equal(R.penWinner([true,true],[true]), -1);
  const five=[1,1,1,1,1].map(Boolean);
  assert.equal(R.penWinner(five,five), -1);
  assert.equal(R.penWinner([...Array(6)].map((_,i)=>i!==5),[...Array(6)].map(()=>true)), 1);
});
test('clamps', () => {
  assert.deepEqual(R.clampShot({x:99,p:'a'}), {x:4.6,p:0});
  assert.deepEqual(R.clampKeep({x:-9,y:9}), {x:-3.5,y:2.4});
});
test('rng is deterministic', () => { const a=R.rng(42), b=R.rng(42); for(let i=0;i<5;i++){const v=a(); assert.equal(v, b()); assert.ok(v>=0&&v<1);} });
test('cmpTarget', () => { assert.equal(R.cmpTarget({hits:5,shots:9},{hits:4,shots:4}), 1); assert.equal(R.cmpTarget({hits:4,shots:9},{hits:4,shots:4}), 0); assert.equal(R.cmpTarget({hits:1,shots:1},{hits:4,shots:4}), -1); });
test('cmpWood order', () => {
  const F=(s)=>({finished:true,prog:3,shots:s}), O=(p,s)=>({finished:false,prog:p,shots:s});
  assert.equal(R.cmpWood(F(20), O(2,5)), 1);
  assert.equal(R.cmpWood(O(2,5), F(20)), -1);
  assert.equal(R.cmpWood(F(5), F(7)), 1);
  assert.equal(R.cmpWood(O(2,9), O(1,4)), 1);
  assert.equal(R.cmpWood(O(1,4), O(1,6)), 1);
  assert.equal(R.cmpWood(O(1,4), O(1,4)), 0);
});
test('validation', () => {
  assert.ok(R.validTarget({hits:3,shots:5,score:5}));
  assert.ok(!R.validTarget({hits:6,shots:5,score:6}));
  assert.ok(!R.validTarget({hits:3,shots:41,score:3}));
  assert.ok(!R.validTarget({hits:3,shots:5,score:10}));
  assert.ok(!R.validTarget({hits:3.5,shots:5,score:3}));
  assert.ok(!R.validTarget(null));
  assert.ok(R.validWood({finished:true,prog:3,shots:3}));
  assert.ok(R.validWood({finished:false,prog:1,shots:4}));
  assert.ok(!R.validWood({finished:true,prog:2,shots:5}));
  assert.ok(!R.validWood({finished:false,prog:1,shots:3}));
  assert.ok(!R.validWood({finished:true,prog:3,shots:81}));
  assert.ok(!R.validWood({finished:'yes',prog:3,shots:5}));
});
test('word lists are the approved ones', () => {
  assert.equal(R.ADJ.length, 30); assert.equal(R.NOUN.length, 28);
  assert.equal(R.ADJ[0],'Swift'); assert.equal(R.NOUN.at(-1),'Free Kick');
  assert.equal(R.nickname('Swift','Hat Trick',7), 'Swift Hat Trick 7');
});

/* the keeper's body counts, not just the hands; a near miss leaves a visible gap */
test('a low shot the diving body flies across is saved', () => {
  const o = R.outcome({ q: 'normal', T: { x: 1.6, y: 0.5 } }, { x: 3.0, y: 0.4 });
  assert.equal(o.goal, false); assert.ok(o.save);
  const left = R.outcome({ q: 'normal', T: { x: -2.0, y: 0.3 } }, { x: -3.2, y: 0.5 });
  assert.equal(left.goal, false);
});
test('the body does not save shots it does not cover', () => {
  assert.equal(R.outcome({ q: 'normal', T: { x: 1.6, y: 2.0 } }, { x: 3.0, y: 0.4 }).goal, true);   // high, over a low dive
  assert.equal(R.outcome({ q: 'normal', T: { x: 3.4, y: 0.5 } }, { x: 2.0, y: 0.4 }).goal, true);   // past the hands
  assert.equal(R.outcome({ q: 'bins', T: { x: 3.2, y: 2.1 } }, { x: 3.0, y: 1.0 }).goal, true);      // top corner still needs hands
  assert.equal(R.outcome({ q: 'normal', T: { x: -1.6, y: 0.5 } }, { x: 3.0, y: 0.4 }).goal, true);   // other side
});
test('a near miss dives close but leaves a clear gap to the ball', () => {
  for (const [k, T] of [[{ x: 2.4, y: 2.2 }, { x: 2.0, y: 1.2 }], [{ x: 3.0, y: 0.4 }, { x: 3.0, y: 1.8 }], [{ x: 1.2, y: 1.0 }, { x: 2.5, y: 1.2 }]]) {
    const p = R.nearMissTarget(k, T), gap = Math.hypot(p.x - T.x, p.y - T.y), moved = Math.hypot(p.x - k.x, p.y - k.y);
    assert.ok(gap >= 0.9, `gap ${gap.toFixed(2)}`);
    assert.ok(moved < Math.hypot(T.x - k.x, T.y - k.y), 'still leans toward the ball');
  }
});

// a goal where the keeper went the right way must never look like the ball went through him:
// the ball stays clear of his whole body (hands back toward the middle), not just his hands
const bodyGap = (h, T) => {
  const s = Math.sign(h.x) || 1, a = { x: h.x - s * 1.8, y: Math.max(0.3, h.y - 0.5) };
  const dx = h.x - a.x, dy = h.y - a.y, t = Math.max(0, Math.min(1, ((T.x - a.x) * dx + (T.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(T.x - (a.x + t * dx), T.y - (a.y + t * dy));
};
test('goalDiveTarget keeps the ball clear of the keeper body on every right-way goal', () => {
  let checked = 0;
  for (let tx = -1.75; tx <= 1.75; tx += 0.25) for (let ty = 0.25; ty <= 2.3; ty += 0.25)
    for (let kx = -3.2; kx <= 3.2; kx += 0.4) for (let ky = 0.2; ky <= 2.2; ky += 0.4) {
      const k = { x: kx, y: ky }, sh = R.makeShot(tx, (ty - 0.2) / 2.75);
      if (sh.q !== 'normal' && sh.q !== 'bins') continue;
      if (R.isCentral(k)) continue;
      const out = R.outcome(sh, k);
      if (!out.goal || Math.sign(sh.T.x) !== Math.sign(k.x)) continue;
      const h = R.goalDiveTarget(k, sh.T);
      checked++;
      assert.ok(bodyGap(h, sh.T) >= 0.8, `ball through keeper: k=${kx.toFixed(1)},${ky.toFixed(1)} T=${sh.T.x.toFixed(2)},${sh.T.y.toFixed(2)} hands=${h.x.toFixed(2)},${h.y.toFixed(2)}`);
      assert.ok(Math.sign(h.x) === Math.sign(k.x), 'he still dives the way he guessed');
      assert.ok(h.y >= 0.1 && h.y <= 2.4 && Math.abs(h.x) <= 3.6, 'hands stay in the goal');
    }
  assert.ok(checked > 200);
});
test('goalDiveTarget leaves a dive alone when the ball is already well clear', () => {
  const k = { x: 2.6, y: 0.4 }, T = { x: 0.9, y: 2.2 };
  assert.deepEqual(R.goalDiveTarget(k, T), k);
});
