import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { weekId, recordScore, recordWin, seedPlayer, boardRoute } from '../lib/boards.mjs';
const rv = m => m && { rank: m.rank, value: m.value };   // your row's place and score

const T0 = Date.parse('2026-12-10T14:00:00Z');
const board = (w, p, q) => runRoute(boardRoute, w.db, { method: 'GET', key: p && p.key, body: {}, query: q, ip: 'x' });
async function setup(n = 3) {
  const w = world(); const ps = [];
  for (let i = 0; i < n; i++) { const p = await w.player('Bold', 'Boot', 10 + i); p.id = await w.id(p); await w.age(p, 7200); ps.push(p); }
  return { w, ps };
}

test('weekId is the Monday of the week in New York', () => {
  assert.equal(weekId(T0), '2026-12-07');
  assert.equal(weekId(Date.parse('2026-12-14T04:30:00Z')), '2026-12-07');   // still Sunday night in New York
  assert.equal(weekId(Date.parse('2026-12-14T05:30:00Z')), '2026-12-14');
});
test('target keeps your best; ties go to the earlier score', async () => {
  const { w, ps: [A, B] } = await setup(2);
  const now = Date.now();   // the board shows the current week, so score in it
  await recordScore(w.db, A.id, 'target', { hits: 6 }, now - 5000);
  await recordScore(w.db, A.id, 'target', { hits: 4 }, now - 4000);
  await recordScore(w.db, B.id, 'target', { hits: 6 }, now);
  const r = await board(w, A, { b: 'target', p: 'week', v: 'everyone' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.rows.map(x => [x.rank, x.name, x.value]), [[1, 'Bold Boot 10', 6], [2, 'Bold Boot 11', 6]]);
  assert.equal(r.body.rows[0].me, true); assert.deepEqual(rv(r.body.me), { rank: 1, value: 6 }); assert.equal(r.body.above, null);
  const rb = await board(w, B, { b: 'target', p: 'week', v: 'everyone' });
  assert.deepEqual(rv(rb.body.me), { rank: 2, value: 6 }); assert.equal(rb.body.above, null);   // #1 is already in the list
  assert.equal(rb.body.rows[0].tag, undefined);
});
test('woodwork counts only finished rounds and keeps the fewest shots', async () => {
  const { w, ps: [A, B] } = await setup(2);
  await recordScore(w.db, A.id, 'wood', { finished: false, prog: 2, shots: 4 }, T0);
  assert.equal((await board(w, A, { b: 'wood', p: 'week', v: 'everyone' })).body.me, null);
  await recordScore(w.db, A.id, 'wood', { finished: true, prog: 3, shots: 9 }, T0);
  await recordScore(w.db, A.id, 'wood', { finished: true, prog: 3, shots: 7 }, T0 + 1000);
  await recordScore(w.db, B.id, 'wood', { finished: true, prog: 3, shots: 5 }, T0 + 2000);
  const r = await board(w, A, { b: 'wood', p: 'all', v: 'everyone' });
  assert.deepEqual(r.body.rows.map(x => [x.name, x.value]), [['Bold Boot 11', 5], ['Bold Boot 10', 7]]);
});
test('wins: no farming one opponent, new players, or yourself', async () => {
  const { w, ps: [A, B] } = await setup(2), now = Date.now();   // player ages are real time, so wins use real time too
  for (let i = 0; i < 4; i++) await recordWin(w.db, A.id, B.id, now + i * 1000);
  const fresh = await w.player('Neon', 'Golazo', 50); fresh.id = await w.id(fresh);
  await recordWin(w.db, A.id, fresh.id, now + 9000);
  await recordWin(w.db, A.id, A.id, now + 9500);
  assert.deepEqual(rv((await board(w, A, { b: 'pen', p: 'week', v: 'everyone' })).body.me), { rank: 1, value: 3 });
  assert.deepEqual(rv((await board(w, A, { b: 'pen', p: 'all', v: 'everyone' })).body.me), { rank: 1, value: 3 });
});
test('a new week is a new board', async () => {
  const { w, ps: [A] } = await setup(1);
  await recordScore(w.db, A.id, 'target', { hits: 6 }, T0);
  await recordScore(w.db, A.id, 'target', { hits: 2 }, Date.parse('2026-12-15T12:00:00Z'));
  assert.equal(await w.db.zcard('lb:target:2026-12-14'), 1);
  assert.equal(Math.ceil(await w.db.zscore('lb:target:2026-12-14', A.id) / 1e10), 2);
});
test('friends view has only you and your friends, with tags', async () => {
  const { w, ps: [A, B, C] } = await setup(3);
  for (const [p, h] of [[A, 3], [B, 5], [C, 7]]) await recordScore(w.db, p.id, 'target', { hits: h }, T0);
  await w.db.sadd(`fr:${A.id}`, B.id); await w.db.hset('pt', B.id, 'Ava R.');
  const r = await board(w, A, { b: 'target', p: 'all', v: 'friends' });
  assert.deepEqual(r.body.rows.map(x => [x.rank, x.name, x.value, x.tag]), [[1, 'Bold Boot 11', 5, 'Ava R.'], [2, 'Bold Boot 10', 3, undefined]]);
  assert.deepEqual(rv(r.body.me), { rank: 2, value: 3 });
  const e = await board(w, A, { b: 'target', p: 'all', v: 'everyone' });
  assert.equal(e.body.rows.find(x => x.name === 'Bold Boot 11').tag, 'Ava R.');   // friends' tags show on Everyone too
});
test('no scores yet is fine; bad params and no key are refused', async () => {
  const { w, ps: [A] } = await setup(1);
  assert.deepEqual((await board(w, A, { b: 'target', p: 'week', v: 'everyone' })).body, { rows: [], me: null, above: null });
  assert.equal((await board(w, A, { b: 'golf', p: 'week', v: 'everyone' })).status, 400);
  assert.equal((await board(w, A, { b: 'h2h', p: 'week', v: 'everyone' })).status, 400);   // replaced by Penalties
  assert.equal((await board(w, null, { b: 'target', p: 'week', v: 'everyone' })).status, 401);
});
test('seeding brings existing records onto the all-time boards once', async () => {
  const { w, ps: [A] } = await setup(1);
  const p = await w.db.get(`p:${A.id}`); p.w = 2; p.best = { target: 5, wood: 0 }; p.seeded = false; await w.db.set(`p:${A.id}`, p);
  await seedPlayer(w.db, await w.db.get(`p:${A.id}`)); await seedPlayer(w.db, await w.db.get(`p:${A.id}`));
  assert.equal((await board(w, A, { b: 'pen', p: 'all', v: 'everyone' })).body.me, null);   // old wins mix match types: the Penalties board starts fresh
  assert.equal((await board(w, A, { b: 'target', p: 'all', v: 'everyone' })).body.me.value, 5);
  assert.equal((await board(w, A, { b: 'wood', p: 'all', v: 'everyone' })).body.me, null);
  assert.equal((await board(w, A, { b: 'target', p: 'week', v: 'everyone' })).body.me, null);
});

test('a 0-hit Target round never shows on the board', async () => {
  const { w, ps: [A, B] } = await setup(2);
  await recordScore(w.db, A.id, 'target', { hits: 0 }, T0);
  await w.db.zadd('lb:target:all', 0 * 1e10 - 5, B.id);         // one saved before this fix
  const r = await board(w, A, { b: 'target', p: 'all', v: 'everyone' });
  assert.deepEqual(r.body.rows, []); assert.equal(r.body.me, null);
  assert.equal((await board(w, B, { b: 'target', p: 'all', v: 'everyone' })).body.me, null);
});

test('just outside the top 20: no repeated row, and your own row has your name and tag', async () => {
  const { w, ps } = await setup(21);
  for (let i = 0; i < 21; i++) await recordScore(w.db, ps[i].id, 'target', { hits: 30 - i }, T0);
  const me = ps[20];
  await w.db.hset('pt', me.id, 'Zoe K.');
  const r = (await board(w, me, { b: 'target', p: 'all', v: 'everyone' })).body;
  assert.equal(r.rows.length, 20);
  assert.equal(r.above, null);                                    // #20 is already in the list
  assert.deepEqual(r.me, { rank: 21, value: 10, name: 'Bold Boot 30', tag: 'Zoe K.' });
});
