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
