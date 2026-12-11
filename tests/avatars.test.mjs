import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { recordScore, boardRoute } from '../lib/boards.mjs';
import { playerRoute } from '../lib/players.mjs';

const act = (w, p, body) => runRoute(playerRoute, w.db, { method: 'POST', key: p.key, body, query: {}, ip: 'x' });
const me = (w, p) => runRoute(playerRoute, w.db, { method: 'GET', key: p.key, body: {}, query: {}, ip: 'x' });
const board = (w, p) => runRoute(boardRoute, w.db, { method: 'GET', key: p.key, body: {}, query: { b: 'target', p: 'all', v: 'everyone' }, ip: 'x' });

test('pick an avatar from the set; it shows on your player and on the leaderboard', async () => {
  const w = world(); const A = await w.player(), B = await w.player('Neon', 'Golazo', 9);
  assert.equal((await me(w, A)).body.player.av, null);
  assert.equal((await act(w, A, { action: 'avatar', av: 3 })).status, 200);
  assert.equal((await me(w, A)).body.player.av, 3);
  await recordScore(w.db, await w.id(A), 'target', { hits: 5 });
  await recordScore(w.db, await w.id(B), 'target', { hits: 4 });
  const rows = (await board(w, B)).body.rows;
  assert.equal(rows[0].av, 3); assert.equal(rows[1].av, undefined);
  assert.equal((await board(w, A)).body.me.av, 3);
  assert.equal((await act(w, A, { action: 'avatar', av: null })).status, 200);   // back to the crest
  assert.equal((await me(w, A)).body.player.av, null);
});

test('only avatars from the set are allowed', async () => {
  const w = world(); const A = await w.player();
  for (const av of [8, -1, 2.5, '3', 'x']) assert.equal((await act(w, A, { action: 'avatar', av })).status, 400);
});
