import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { roundRoute } from '../lib/rounds.mjs';
import { boardRoute } from '../lib/boards.mjs';
const rv = m => m && { rank: m.rank, value: m.value };   // your row's place and score

const round = async (w, p, body, id) => { if (id && body.result) await w.rewind(id); return runRoute(roundRoute, w.db, { method: 'POST', key: p && p.key, body, query: id ? { id } : {}, ip: 'x' }); };
const board = (w, p, b, per = 'week') => runRoute(boardRoute, w.db, { method: 'GET', key: p.key, body: {}, query: { b, p: per, v: 'everyone' }, ip: 'x' });

test('a solo target round counts once', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7);
  const s = await round(w, A, { mode: 'target', coach: 'ethan' });
  assert.equal(s.status, 201); assert.equal(s.body.round.mode, 'target'); assert.ok(Number.isInteger(s.body.round.seed));
  const id = s.body.round.id, res = { hits: 5, shots: 7, score: 6 };
  const r = await round(w, A, { result: res }, id);
  assert.deepEqual(r.body, { saved: true, week: { rank: 1 } });
  assert.deepEqual((await round(w, A, { result: { hits: 9, shots: 9, score: 9 } }, id)).body, { saved: false });
  assert.equal((await board(w, A, 'target')).body.me.value, 5);
  assert.equal((await w.me(A)).best.target, 5);
});
test('unfinished woodwork saves but is not on the board', async () => {
  const w = world(); const A = await w.player();
  const { id } = (await round(w, A, { mode: 'wood' })).body.round;
  assert.deepEqual((await round(w, A, { result: { finished: false, prog: 2, shots: 9 } }, id)).body, { saved: true, week: null });
  assert.equal((await board(w, A, 'wood')).body.me, null);
});
test('bad results, other players and no key are refused', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const { id } = (await round(w, A, { mode: 'target', coach: 'colin' })).body.round;
  assert.equal((await round(w, A, { result: { hits: 50, shots: 9, score: 50 } }, id)).status, 400);
  assert.equal((await round(w, B, { result: { hits: 1, shots: 1, score: 1 } }, id)).status, 404);
  assert.equal((await round(w, null, { mode: 'wood' })).status, 401);
  assert.equal((await round(w, A, { mode: 'pen' })).status, 400);
});
test('Head 2 Head results feed the boards', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  await w.age(A, 7200); await w.age(B, 7200);
  const { id } = (await w.create(A, { mode: 'target', coach: 'ethan' })).body.match;
  await w.play(A, id, { hits: 6, shots: 8, score: 7 });
  await w.act(B, id, { action: 'join' });
  await w.play(B, id, { hits: 3, shots: 8, score: 3 });
  assert.equal((await board(w, A, 'target')).body.rows.length, 2);
  assert.equal((await board(w, A, 'pen')).body.me, null);                  // a Target match win isn't a penalties win
});
test('a penalties match win goes on the Penalties board', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  await w.age(A, 7200); await w.age(B, 7200);
  const { id } = (await w.create(A, { mode: 'pen' })).body.match;
  for (let i = 0; i < 3; i++) {
    await w.act(A, id, { action: 'shot', x: -2.3, p: .36 }); await w.act(B, id, { action: 'dive', x: 2.2, y: 1.2 });   // A scores
    await w.act(B, id, { action: 'shot', x: 4.2, p: .3 }); await w.act(A, id, { action: 'dive', x: 2.2, y: 1.2 });     // B misses
  }
  assert.equal((await w.get(A, id)).body.match.status, 'done');
  assert.deepEqual(rv((await board(w, A, 'pen')).body.me), { rank: 1, value: 1 });
  assert.equal((await board(w, B, 'pen')).body.me, null);
});
test('two results sent at the same moment count once', async () => {
  const w = world(); const A = await w.player();
  const { id } = (await round(w, A, { mode: 'target', coach: 'ethan' })).body.round;
  const rs = await Promise.all([round(w, A, { result: { hits: 4, shots: 5, score: 4 } }, id), round(w, A, { result: { hits: 4, shots: 5, score: 4 } }, id)]);
  assert.deepEqual(rs.map(r => r.body.saved).sort(), [false, true]);
});
