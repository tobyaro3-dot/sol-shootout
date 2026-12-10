import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { roundRoute } from '../lib/rounds.mjs';
import { friendsRoute } from '../lib/friends.mjs';
import { playerRoute } from '../lib/players.mjs';

const round = (w, p, body, id) => runRoute(roundRoute, w.db, { method: 'POST', key: p.key, body, query: id ? { id } : {}, ip: 'x' });
const fr = (w, p, body) => runRoute(friendsRoute, w.db, { method: body ? 'POST' : 'GET', key: p.key, body: body || {}, query: {}, ip: 'x' });
const code = l => l.split('/').pop();

test('a target result that arrives too fast, or with impossible numbers, is refused', async () => {
  const w = world(); const A = await w.player();
  const { id } = (await round(w, A, { mode: 'target', coach: 'ethan' })).body.round;
  assert.deepEqual(await round(w, A, { result: { hits: 5, shots: 6, score: 5 } }, id), { status: 400, body: { error: 'too_fast' } });
  const rd = await w.db.get(`rd:${id}`); rd.at -= 40000; await w.db.set(`rd:${id}`, rd);
  assert.equal((await round(w, A, { result: { hits: 30, shots: 30, score: 30 } }, id)).status, 400);   // over the 26-shot cap
  assert.equal((await round(w, A, { result: { hits: 5, shots: 6, score: 5 } }, id)).body.saved, true);
});
test('a woodwork round needs at least a second per shot', async () => {
  const w = world(); const A = await w.player();
  const { id } = (await round(w, A, { mode: 'wood' })).body.round;
  assert.equal((await round(w, A, { result: { finished: true, prog: 3, shots: 3 } }, id)).status, 400);
  const rd = await w.db.get(`rd:${id}`); rd.at -= 4000; await w.db.set(`rd:${id}`, rd);
  assert.equal((await round(w, A, { result: { finished: true, prog: 3, shots: 3 } }, id)).body.saved, true);
});
test('a Head 2 Head target result that arrives too fast is refused', async () => {
  const w = world(); const A = await w.player();
  const { id } = (await w.create(A, { mode: 'target', coach: 'ethan' })).body.match;
  await w.act(A, id, { action: 'start' });
  assert.deepEqual(await w.act(A, id, { action: 'result', result: { hits: 5, shots: 6, score: 5 } }), { status: 400, body: { error: 'too_fast' } });
});
test('a removed friend can come back with your new link, not an old one', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const old = code((await fr(w, A)).body.link);
  await fr(w, B, { action: 'link', code: old }); await fr(w, A, { action: 'remove', id: await w.id(B) });
  assert.equal((await fr(w, B, { action: 'link', code: old })).body.error, 'link_dead');
  const fresh = code((await fr(w, A, { action: 'newlink' })).body.link);
  assert.equal((await fr(w, B, { action: 'link', code: fresh })).status, 200);
});
test('after a match, both players have to tap Add', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const { id } = (await w.create(A, { mode: 'wood' })).body.match;
  await w.act(B, id, { action: 'join' });
  for (const [p, s] of [[A, 4], [B, 6]]) { await w.act(p, id, { action: 'start' }); const m = await w.db.get(`m:${id}`); m.startedAt = [0, 0]; await w.db.set(`m:${id}`, m); await w.act(p, id, { action: 'result', result: { finished: true, prog: 3, shots: s } }); }
  const first = await fr(w, B, { action: 'match', matchId: id });
  assert.deepEqual(first.body, { pending: true });
  assert.deepEqual((await fr(w, B)).body.friends, []);
  assert.equal((await w.get(A, id)).body.match.oppAsked, true);
  const second = await fr(w, A, { action: 'match', matchId: id });
  assert.equal(second.body.friend.name, 'Neon Golazo 9');
  assert.equal((await fr(w, B)).body.friends.length, 1);
});
test('changing your tag does not undo a move saved at the same moment', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const { id } = (await w.create(A, { mode: 'pen' })).body.match;
  const real = w.db.get.bind(w.db); let hit = false, shot = null;
  w.db.get = async k => { const v = await real(k); if (k === `m:${id}` && !hit && v) { hit = true; shot = await w.act(A, id, { action: 'shot', x: 1, p: .3 }); } return v; };
  await runRoute(playerRoute, w.db, { method: 'POST', key: A.key, body: { action: 'tag', first: 'Marcus', initial: 'L' }, query: {}, ip: 'x' });
  w.db.get = real;
  const m = await w.db.get(`m:${id}`);
  // the move is either saved or refused as busy (the phone retries); it is never silently lost
  if (shot.status === 200) assert.ok(m.pending, 'a saved shot survived'); else assert.equal(shot.body.error, 'busy');
  assert.equal(m.tags[0], 'Marcus L.');
});
