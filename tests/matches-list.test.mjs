import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { listRoute } from '../lib/matches.mjs';
import { sha256 } from '../lib/util.mjs';
const list = (w, p) => runRoute(listRoute, w.db, { method: 'GET', key: p && p.key, body: {}, query: {}, ip: 'x' });

test('lists your matches, your turn first, with your player card', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const m1 = (await w.create(A, { mode: 'wood' })).body.match.id;           // A still to play: your turn
  const m2 = (await w.create(A, { mode: 'pen' })).body.match.id;
  await w.act(A, m2, { action: 'shot', x: -2.3, p: .36 });                   // waiting on B
  const m3 = (await w.create(B, { mode: 'target', coach: 'ethan' })).body.match.id;
  await w.act(B, m3, { action: 'result', result: { hits: 1, shots: 2, score: 1 } });
  await w.act(A, m3, { action: 'join' });                                    // A to play
  const r = await list(w, A);
  assert.equal(r.status, 200); assert.equal(r.body.player.name, 'Swift Striker 7');
  const ids = r.body.matches.map(m => m.id);
  assert.deepEqual(new Set(ids), new Set([m1, m2, m3]));
  assert.deepEqual(r.body.matches.map(m => m.yourTurn), [true, true, false]);
  assert.equal(ids[2], m2);
});
test('done matches come after active ones', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const done = (await w.create(A, { mode: 'wood' })).body.match.id;
  await w.act(A, done, { action: 'result', result: { finished: true, prog: 3, shots: 4 } });
  await w.act(B, done, { action: 'join' });
  await w.act(B, done, { action: 'result', result: { finished: true, prog: 3, shots: 5 } });
  const open = (await w.create(A, { mode: 'pen' })).body.match.id;
  await w.act(A, open, { action: 'shot', x: 1, p: .3 });
  const r = await list(w, A);
  assert.deepEqual(r.body.matches.map(m => [m.id, m.status]), [[open, 'open'], [done, 'done']]);
});
test('expired matches are pruned', async () => {
  const w = world(); const A = await w.player();
  const id = (await w.create(A, { mode: 'wood' })).body.match.id;
  w.advance(604801);
  const r = await list(w, A);
  assert.deepEqual(r.body.matches, []);
  const pid = await w.db.get(`pk:${sha256(A.key)}`);
  assert.deepEqual(await w.db.smembers(`pm:${pid}`), []);
  void id;
});
test('needs a player', async () => {
  const w = world();
  assert.equal((await list(w, null)).status, 401);
});
