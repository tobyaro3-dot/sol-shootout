import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { statsRoute, track } from '../lib/stats.mjs';
import { authPlayer } from '../lib/util.mjs';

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

test('a solo or one-phone game counts its player as played today, when the phone has one', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7);
  for (const k of await w.db.scan('st:u:*')) await w.db.del(k);   // a later day: made the player before, nothing played yet
  const before = (await get(w)).body.active.today;
  assert.equal(before, 0);
  const r = await runRoute(statsRoute, w.db, { method: 'POST', key: A.key, body: { e: 'local_cpu' }, query: {}, ip: 'x' });
  assert.equal(r.status, 200);
  const s = (await get(w)).body;
  assert.equal(s.active.today, before + 1); assert.equal(s.active.week, before + 1);
  assert.equal(s.games.week.local_cpu, 1);
  // the same player again is still 1 player
  await runRoute(statsRoute, w.db, { method: 'POST', key: A.key, body: { e: 'local_pvp' }, query: {}, ip: 'x' });
  assert.equal((await get(w)).body.active.today, before + 1);
});

test('a bad or signed-out key still counts the game, just not a player', async () => {
  const w = world();
  const r = await runRoute(statsRoute, w.db, { method: 'POST', key: 'not-a-real-key', body: { e: 'local_target' }, query: {}, ip: 'x' });
  assert.equal(r.status, 200);
  const s = (await get(w)).body;
  assert.equal(s.games.week.local_target, 1); assert.equal(s.active.today, 0);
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

const post = (w, e, key) => runRoute(statsRoute, w.db, { method: 'POST', key, body: { e }, query: {}, ip: 'x' });

test('the owner can stop their own plays from counting, and undo it', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7);
  for (const k of await w.db.scan('st:u:*')) await w.db.del(k);
  const r = await post(w, 'exclude_me', A.key);
  assert.equal(r.status, 200); assert.equal(r.body.excluded, true);
  await post(w, 'local_cpu', A.key);                 // a solo game on their phone
  const id = (await authPlayer(w.db, A.key)).id;
  await track(w.db, 'round_wood', id);               // an online round
  let s = (await get(w)).body;
  assert.equal(s.games.week.local_cpu || 0, 0); assert.equal(s.games.week.round_wood || 0, 0); assert.equal(s.active.today, 0);
  assert.equal((await post(w, 'include_me', A.key)).body.excluded, false);
  await post(w, 'local_cpu', A.key);
  s = (await get(w)).body;
  assert.equal(s.games.week.local_cpu, 1); assert.equal(s.active.today, 1);
});

test('excluding needs a real player key', async () => {
  const w = world();
  const r = await post(w, 'exclude_me', 'not-a-key');
  assert.equal(r.status, 200); assert.equal(r.body.excluded, false);
});
