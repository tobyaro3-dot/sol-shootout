import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
const GOAL = { x: -2.3, p: .36 }, MISS = { x: 4.2, p: .3 }; // keeper diving right (2.2) lets GOAL in; MISS is wide
const DIVE = { x: 2.2, y: 1.2 };

async function setup() {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const { id } = (await w.create(A, { mode: 'pen' })).body.match;
  return { w, A, B, id };
}

test('first shot is hidden from the keeper until the dive', async () => {
  const { w, A, B, id } = await setup();
  const s = await w.act(A, id, { action: 'shot', ...GOAL });
  assert.equal(s.status, 200); assert.equal(s.body.match.yourTurn, false);
  const vb = await w.get(B, id);
  assert.equal(vb.body.match.incoming, true); assert.equal(vb.body.match.yourTurn, true);
  const raw = JSON.stringify(vb.body) + JSON.stringify(s.body) + JSON.stringify((await w.get(A, id)).body);
  assert.equal(raw.includes('-2.3'), false); assert.equal(raw.includes('pending'), false);
  const d = await w.act(B, id, { action: 'dive', ...DIVE });
  assert.deepEqual(d.body.kick, { x: -2.3, p: .36, goal: true });
  assert.deepEqual(d.body.match.kicks, [[true], []]);
  assert.equal(d.body.match.you, 1); assert.equal(d.body.match.yourTurn, true); assert.equal(d.body.match.incoming, false);
});
test('moves out of order are refused', async () => {
  const { w, A, B, id } = await setup();
  assert.deepEqual(await w.act(B, id, { action: 'dive', ...DIVE }), { status: 409, body: { error: 'not_your_turn' } });
  await w.act(A, id, { action: 'shot', ...GOAL });
  assert.deepEqual(await w.act(A, id, { action: 'shot', ...GOAL }), { status: 409, body: { error: 'not_your_turn' } });
  assert.deepEqual(await w.act(A, id, { action: 'dive', ...DIVE }), { status: 409, body: { error: 'not_your_turn' } });
  assert.deepEqual(await w.act(B, id, { action: 'shot', ...GOAL }), { status: 409, body: { error: 'not_your_turn' } });
  await w.act(B, id, { action: 'dive', ...DIVE });
  const C = await w.player('Bold', 'Boot', 3);
  assert.equal((await w.act(C, id, { action: 'shot', ...GOAL })).status, 409);
});
test('silly numbers are clamped', async () => {
  const { w, A, B, id } = await setup();
  await w.act(A, id, { action: 'shot', x: 99, p: 'a' });
  const d = await w.act(B, id, { action: 'dive', x: 'left', y: -5 });
  assert.deepEqual(d.body.kick, { x: 4.6, p: 0, goal: false });
});
async function turn(w, shooter, keeper, id, shot) {
  const s = await w.act(shooter, id, { action: 'shot', ...shot }); assert.equal(s.status, 200, JSON.stringify(s.body));
  const d = await w.act(keeper, id, { action: 'dive', ...DIVE }); assert.equal(d.status, 200, JSON.stringify(d.body));
  return d.body.match;
}
test('ends as soon as it is decided, and records update', async () => {
  const { w, A, B, id } = await setup();
  let m;
  for (let i = 0; i < 3; i++) { m = await turn(w, A, B, id, GOAL); assert.equal(m.status, 'active'); m = await turn(w, B, A, id, MISS); }
  assert.equal(m.status, 'done'); assert.equal(m.winner, 0); // 3-0 after three each: B can't catch up
  assert.deepEqual(m.kicks, [[true, true, true], [false, false, false]]);
  assert.equal(m.yourTurn, false);
  assert.equal((await w.get(B, id)).body.match.yourTurn, false);
  assert.equal((await w.me(A)).w, 1); assert.equal((await w.me(B)).l, 1);
  assert.equal((await w.act(A, id, { action: 'shot', ...GOAL })).status, 409);
});
test('sudden death after 5-5', async () => {
  const { w, A, B, id } = await setup();
  let m;
  for (let i = 0; i < 5; i++) { await turn(w, A, B, id, GOAL); m = await turn(w, B, A, id, GOAL); }
  assert.equal(m.status, 'active');
  await turn(w, A, B, id, MISS); m = await turn(w, B, A, id, GOAL);
  assert.equal(m.winner, 1); assert.equal(m.status, 'done');
});
test('two dives at once: exactly one counts', async () => {
  const { w, A, B, id } = await setup();
  await w.act(A, id, { action: 'shot', ...GOAL });
  const rs = await Promise.all([w.act(B, id, { action: 'dive', ...DIVE }), w.act(B, id, { action: 'dive', ...DIVE })]);
  assert.deepEqual(rs.map(r => r.status).sort(), [200, 409]);
  assert.deepEqual((await w.get(B, id)).body.match.kicks, [[true], []]);
});
test('creator cannot dive on their own shot to join', async () => {
  const { w, A, id } = await setup();
  await w.act(A, id, { action: 'shot', ...GOAL });
  assert.equal((await w.act(A, id, { action: 'dive', ...DIVE })).status, 409);
});

test('the last finished kick is kept for a replay, for the two players only', async () => {
  const { w, A, B, id } = await setup();
  assert.equal((await w.get(A, id)).body.match.last, null);
  await w.act(A, id, { action: 'shot', ...GOAL });
  assert.equal((await w.get(A, id)).body.match.last, null);            // nothing finished yet
  await w.act(B, id, { action: 'dive', ...DIVE });
  const last = { by: 0, x: -2.3, p: .36, k: { x: 2.2, y: 1.2 }, goal: true, n: 1 };
  assert.deepEqual((await w.get(A, id)).body.match.last, last);
  assert.deepEqual((await w.get(B, id)).body.match.last, last);
  const C = await w.player('Bold', 'Boot', 3);
  assert.equal((await w.get(C, id)).body.match.last, null);
  await w.act(B, id, { action: 'shot', ...MISS });
  const raw = JSON.stringify((await w.get(A, id)).body);
  assert.equal(raw.includes('4.2'), false);                            // the new shot stays hidden
});

test('a penalties match shows each kicker their own and the other ball', async () => {
  const { world } = await import('./helpers.mjs');
  const { runRoute: run } = await import('../lib/http.mjs');
  const { playerRoute: pr } = await import('../lib/players.mjs');
  const w = world(), a = await w.player('Swift', 'Striker', 31), b = await w.player('Neon', 'Golazo', 32);
  await run(pr, w.db, { method: 'POST', key: a.key, ip: 'x', query: {}, body: { action: 'locker', p: { goals: 10, best: 2 }, eq: { id: 'sun' } } });
  const c = await w.create(a, { mode: 'pen' });
  const m = c.body.match;
  assert.deepEqual(m.players[0].ball, { id: 'sun' });
  const g = await w.get(b, m.id);
  assert.deepEqual(g.body.match.players[0].ball, { id: 'sun' });
});
