import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { statsRoute, track } from '../lib/stats.mjs';

const get = w => runRoute(statsRoute, w.db, { method: 'GET', body: {}, query: {}, ip: 'x' });
const beacon = (w, e, ip = 'x') => runRoute(statsRoute, w.db, { method: 'POST', body: { e }, query: {}, ip });

test('players, active players and games are counted; only totals come back', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const id = (await w.create(A, { mode: 'wood' })).body.match.id;
  await w.act(B, id, { action: 'join' });
  await w.play(A, id, { finished: true, prog: 3, shots: 5 });
  await w.play(B, id, { finished: true, prog: 3, shots: 7 });
  await beacon(w, 'local_cpu'); await beacon(w, 'local_cpu'); await beacon(w, 'local_pvp');
  const s = (await get(w)).body;
  assert.equal(s.players.total, 2); assert.equal(s.players.week, 2);
  assert.equal(s.active.today, 2); assert.equal(s.active.week, 2);
  assert.equal(s.games.week.match_wood, 1); assert.equal(s.games.week.match_done, 1);
  assert.equal(s.games.week.local_cpu, 2); assert.equal(s.games.week.local_pvp, 1);
  assert.equal(s.days.length, 7);
  assert.equal(JSON.stringify(s).includes('Swift'), false);              // no names, ever
});

test('the beacon only takes known game events and is rate limited', async () => {
  const w = world();
  assert.equal((await beacon(w, 'match_wood')).status, 400);                // server-side events can't be faked
  assert.equal((await beacon(w, 'nonsense')).status, 400);
  let last;
  for (let i = 0; i < 61; i++) last = await beacon(w, 'local_cpu', 'spam');
  assert.equal(last.status, 429);
});

test('players made before stats existed are counted once', async () => {
  const w = world(); await w.player('Swift', 'Striker', 7); await w.player('Neon', 'Golazo', 9);
  await w.db.del('st:base'); for (const k of await w.db.scan('st:e:player_new:*')) await w.db.del(k);
  assert.equal((await get(w)).body.players.total, 2);
  await w.player('Bold', 'Boot', 3);
  assert.equal((await get(w)).body.players.total, 3);
});

test('track never throws', async () => {
  const w = world(); w.db.incr = async () => { throw new Error('down'); };
  await track(w.db, 'local_cpu', 'p1');
});

test('playing a friend\'s match counts as active, even without starting one', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const id = (await w.create(A, { mode: 'wood' })).body.match.id;
  for (const k of await w.db.scan('st:u:*')) await w.db.del(k);          // as if both signed up on an earlier day
  await w.act(B, id, { action: 'join' });
  assert.equal((await get(w)).body.active.today, 1);
});
