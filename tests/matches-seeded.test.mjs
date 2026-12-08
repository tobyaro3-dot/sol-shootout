import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';

test('target challenge from create to draw', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const c = await w.create(A, { mode: 'target', coach: 'ethan' });
  assert.equal(c.status, 201);
  const m = c.body.match;
  assert.equal(m.status, 'open'); assert.equal(m.coach, 'ethan'); assert.equal(m.you, 0); assert.equal(m.yourTurn, true);
  assert.ok(Number.isInteger(m.seed) && m.seed >= 0 && m.seed < 2 ** 32);
  assert.equal(m.link, `/m/${m.id}`); assert.match(m.id, /^[A-HJKMNP-Z2-9]{6}$/);
  assert.deepEqual(m.players, [{ name: 'Swift Striker 7' }, null]);

  const r1 = await w.act(A, m.id, { action: 'result', result: { hits: 6, shots: 9, score: 8 } });
  assert.equal(r1.status, 200); assert.equal(r1.body.match.yourTurn, false);
  assert.equal((await w.me(A)).best.target, 6);
  assert.deepEqual(await w.act(A, m.id, { action: 'join' }), { status: 409, body: { error: 'own_match' } });

  const seenByB = (await w.get(B, m.id)).body.match;
  assert.equal(seenByB.you, null); assert.deepEqual(seenByB.results[0], { hits: 6, shots: 9, score: 8 });
  const j = await w.act(B, m.id, { action: 'join' });
  assert.equal(j.body.match.you, 1); assert.equal(j.body.match.status, 'active'); assert.equal(j.body.match.yourTurn, true);
  const r2 = await w.act(B, m.id, { action: 'result', result: { hits: 6, shots: 12, score: 6 } });
  assert.equal(r2.body.match.status, 'done'); assert.equal(r2.body.match.winner, -1);
  assert.equal((await w.me(A)).d, 1); assert.equal((await w.me(B)).d, 1);
  assert.equal((await w.me(A)).w, 0);

  const C = await w.player('Bold', 'Boot', 3);
  assert.deepEqual(await w.act(C, m.id, { action: 'join' }), { status: 409, body: { error: 'full' } });
});
test('woodwork: finished beats not finished; records update', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const { id } = (await w.create(A, { mode: 'wood' })).body.match;
  await w.act(A, id, { action: 'result', result: { finished: false, prog: 2, shots: 9 } });
  await w.act(B, id, { action: 'join' });
  const r = await w.act(B, id, { action: 'result', result: { finished: true, prog: 3, shots: 15 } });
  assert.equal(r.body.match.winner, 1);
  assert.equal((await w.me(B)).w, 1); assert.equal((await w.me(A)).l, 1);
  assert.equal((await w.me(B)).best.wood, 15); assert.equal((await w.me(A)).best.wood, 0);
});
test('bad results and double submits leave the match unchanged', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7);
  const { id } = (await w.create(A, { mode: 'target', coach: 'colin' })).body.match;
  assert.deepEqual(await w.act(A, id, { action: 'result', result: { hits: 50, shots: 9, score: 50 } }), { status: 400, body: { error: 'bad_result' } });
  await w.act(A, id, { action: 'result', result: { hits: 2, shots: 4, score: 2 } });
  assert.deepEqual(await w.act(A, id, { action: 'result', result: { hits: 9, shots: 9, score: 9 } }), { status: 409, body: { error: 'not_your_turn' } });
  assert.deepEqual((await w.get(A, id)).body.match.results[0], { hits: 2, shots: 4, score: 2 });
});
test('a player who has not joined cannot submit', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const { id } = (await w.create(A, { mode: 'target', coach: 'colin' })).body.match;
  assert.equal((await w.act(B, id, { action: 'result', result: { hits: 2, shots: 4, score: 2 } })).status, 409);
});
test('bad modes and coaches are rejected', async () => {
  const w = world(); const A = await w.player();
  assert.deepEqual(await w.create(A, { mode: 'golf' }), { status: 400, body: { error: 'bad_mode' } });
  assert.deepEqual(await w.create(A, { mode: 'target', coach: 'mom' }), { status: 400, body: { error: 'bad_mode' } });
  assert.equal((await w.create({ key: 'nope' }, { mode: 'wood' })).status, 401);
});
test('untouched matches expire after 7 days; unknown ids are gone', async () => {
  const w = world(); const A = await w.player();
  const { id } = (await w.create(A, { mode: 'wood' })).body.match;
  w.advance(604799); assert.equal((await w.get(A, id)).status, 200);
  await w.act(A, id, { action: 'result', result: { finished: true, prog: 3, shots: 4 } }); // touching refreshes
  w.advance(604799); assert.equal((await w.get(A, id)).status, 200);
  w.advance(2); assert.deepEqual(await w.get(A, id), { status: 404, body: { error: 'gone' } });
  assert.deepEqual(await w.get(null, 'ZZZZZZ'), { status: 404, body: { error: 'gone' } });
});
test('anyone with the link can look without a player', async () => {
  const w = world(); const A = await w.player();
  const { id } = (await w.create(A, { mode: 'wood' })).body.match;
  const v = await w.get(null, id); assert.equal(v.status, 200); assert.equal(v.body.match.you, null);
  assert.equal(JSON.stringify(v.body).includes('pending'), false);
});
