import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('../balls.js');

test('a new player has only the Classic ball', () => {
  const p = B.blank();
  assert.deepEqual(B.IDS.filter(id => B.unlocked(id, p)), ['classic']);
});

test('goals, runs and modes unlock the right balls', () => {
  let p = B.blank();
  for (let i = 0; i < 4; i++) p = B.kick(p, true);
  p = B.kick(p, false);
  for (let i = 0; i < 6; i++) p = B.kick(p, true);
  assert.equal(p.goals, 10); assert.equal(p.best, 6); assert.equal(p.cur, 6);
  assert.ok(B.unlocked('sun', p)); assert.ok(B.unlocked('club', p)); assert.ok(!B.unlocked('custom', p));
  p = B.played(B.played(B.played(p, 'cpu'), 'target'), 'cpu');
  assert.ok(!B.unlocked('retro', p));
  p = B.played(p, 'wood');
  assert.ok(B.unlocked('retro', p));
  assert.ok(!B.unlocked('coach', p));
});

test('a miss ends the run but keeps the best', () => {
  let p = B.blank();
  for (let i = 0; i < 3; i++) p = B.kick(p, true);
  p = B.kick(p, false);
  assert.equal(p.cur, 0); assert.equal(p.best, 3);
});

test('merging two copies keeps the most of each', () => {
  const a = { goals: 12, cur: 2, best: 3, modes: ['cpu'], coach: false };
  const b = { goals: 8, cur: 1, best: 5, modes: ['wood', 'nope'], coach: true };
  assert.deepEqual(B.merge(a, b), { goals: 12, cur: 2, best: 5, modes: ['cpu', 'wood'], coach: true });
});

test('progress from outside is cleaned', () => {
  assert.deepEqual(B.cleanProg({ goals: -4, cur: 'x', best: 2.7, modes: 'cpu', coach: 'yes' }), { goals: 0, cur: 0, best: 2, modes: [], coach: false });
});

test('a ball choice only allows known balls and palette colours', () => {
  assert.deepEqual(B.cleanBall({ id: 'gold' }), { id: 'classic' });
  assert.deepEqual(B.cleanBall({ id: 'sun', main: '#fff' }), { id: 'sun' });
  assert.deepEqual(B.cleanBall({ id: 'custom', pat: 'Panels', main: '#e0115f', accent: '<b>', trim: '#111111' }),
    { id: 'custom', pat: 'Panels', main: '#e0115f', accent: '#E5DA1A', trim: '#111111' });
});
