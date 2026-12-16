import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../crowd.js');

// teams: 0 blue, 1 yellow, -1 neutral
test('fans cheer when their team scores and groan when the other team scores', () => {
  assert.equal(C.feel(1, 1, true), 'cheer');
  assert.equal(C.feel(0, 1, true), 'groan');
  assert.equal(C.feel(0, 0, true), 'cheer');
  assert.equal(C.feel(1, 0, true), 'groan');
});

test('fans celebrate when the other team misses and groan when theirs does', () => {
  assert.equal(C.feel(0, 1, false), 'cheer');
  assert.equal(C.feel(1, 1, false), 'groan');
  assert.equal(C.feel(1, 0, false), 'cheer');
  assert.equal(C.feel(0, 0, false), 'groan');
});

test('neutral fans cheer any goal and groan any miss', () => {
  assert.equal(C.feel(-1, 0, true), 'cheer');
  assert.equal(C.feel(-1, 1, false), 'groan');
});

test('the shooting team follows the mode: solo target and woodwork are the Sol (yellow) side', () => {
  assert.equal(C.shooterTeam('cpu', 0, false), 0);
  assert.equal(C.shooterTeam('cpu', 1, false), 1);
  assert.equal(C.shooterTeam('pvp', 1, false), 1);
  assert.equal(C.shooterTeam('target', 0, false), 1);
  assert.equal(C.shooterTeam('wood', 0, false), 1);
  assert.equal(C.shooterTeam('wood', 0, true), 0);
});

test('a target or woodwork hit makes the whole crowd celebrate, both ends and neutrals', () => {
  const m = { on: true, all: true, shooter: 1, goal: true };
  for (const team of [0, 1, -1]) assert.equal(C.kindFor(m, team), 'cheer');
  assert.equal(C.kindFor({ on: true, all: false, shooter: 1, goal: true }, 0), 'groan');
  assert.equal(C.kindFor({ on: false }, 1), 'idle');
});
