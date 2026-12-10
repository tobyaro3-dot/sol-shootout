import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { friendsRoute } from '../lib/friends.mjs';
import { playerRoute } from '../lib/players.mjs';
import { listRoute } from '../lib/matches.mjs';

const fr = (w, p, body) => runRoute(friendsRoute, w.db, { method: body ? 'POST' : 'GET', key: p && p.key, body: body || {}, query: {}, ip: 'x' });
const code = link => link.split('/').pop();
async function three() {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9), C = await w.player('Bold', 'Boot', 3);
  for (const p of [A, B, C]) p.id = await w.id(p);
  await runRoute(playerRoute, w.db, { method: 'POST', key: A.key, body: { action: 'tag', first: 'Marcus', initial: 'L' }, query: {}, ip: 'x' });
  return { w, A, B, C };
}

test('a friend link makes you friends both ways, with tags', async () => {
  const { w, A, B } = await three();
  const g = await fr(w, A); assert.equal(g.status, 200); assert.match(g.body.link, /^\/f\/[A-Z0-9]{8}$/); assert.deepEqual(g.body.friends, []);
  assert.equal((await fr(w, A)).body.link, g.body.link);                    // same link until you ask for a new one
  const r = await fr(w, B, { action: 'link', code: code(g.body.link) });
  assert.deepEqual(r.body, { friend: { id: A.id, name: 'Swift Striker 7', tag: 'Marcus L.' } });
  assert.deepEqual((await fr(w, A)).body.friends, [{ id: B.id, name: 'Neon Golazo 9', tag: null }]);
  assert.deepEqual((await fr(w, B)).body.friends, [{ id: A.id, name: 'Swift Striker 7', tag: 'Marcus L.' }]);
  assert.equal(JSON.stringify((await fr(w, B)).body).match(/key|recovery/), null);
});
test('your own link, dead links, removing and blocking', async () => {
  const { w, A, B, C } = await three();
  const link = code((await fr(w, A)).body.link);
  assert.deepEqual(await fr(w, A, { action: 'link', code: link }), { status: 409, body: { error: 'own_link' } });
  assert.deepEqual(await fr(w, B, { action: 'link', code: 'ZZZZZZZZ' }), { status: 409, body: { error: 'link_dead' } });
  await fr(w, B, { action: 'link', code: link });
  assert.equal((await fr(w, A, { action: 'remove', id: B.id })).status, 200);
  assert.deepEqual((await fr(w, A)).body.friends, []); assert.deepEqual((await fr(w, B)).body.friends, []);
  assert.deepEqual(await fr(w, B, { action: 'link', code: link }), { status: 409, body: { error: 'link_dead' } });
  const fresh = code((await fr(w, A, { action: 'newlink' })).body.link);
  assert.notEqual(fresh, link);
  assert.deepEqual(await fr(w, C, { action: 'link', code: link }), { status: 409, body: { error: 'link_dead' } });
  assert.equal((await fr(w, C, { action: 'link', code: fresh })).status, 200);
});
test('add a friend after a finished match', async () => {
  const { w, A, B } = await three();
  const { id } = (await w.create(A, { mode: 'wood' })).body.match;
  await w.act(B, id, { action: 'join' });
  assert.equal((await fr(w, A, { action: 'match', matchId: id })).status, 409);    // not finished yet
  await w.play(A, id, { finished: true, prog: 3, shots: 4 });
  const done = await w.play(B, id, { finished: true, prog: 3, shots: 6 });
  assert.equal(done.body.match.oppFriend, false);
  assert.deepEqual((await fr(w, B, { action: 'match', matchId: id })).body, { pending: true });
  assert.equal((await fr(w, A, { action: 'match', matchId: id })).body.friend.name, 'Neon Golazo 9');
  assert.equal((await w.get(A, id)).body.match.oppFriend, true);
});
test('challenge a friend: the match is waiting on their phone', async () => {
  const { w, A, B, C } = await three();
  await fr(w, B, { action: 'link', code: code((await fr(w, A)).body.link) });
  const m = await w.create(A, { mode: 'wood', to: B.id });
  assert.equal(m.status, 201); assert.equal(m.body.match.players[1].name, 'Neon Golazo 9');
  const list = await runRoute(listRoute, w.db, { method: 'GET', key: B.key, body: {}, query: {}, ip: 'x' });
  assert.equal(list.body.matches[0].id, m.body.match.id); assert.equal(list.body.matches[0].yourTurn, true);
  assert.deepEqual(await w.create(A, { mode: 'wood', to: C.id }), { status: 409, body: { error: 'not_friend' } });
  assert.equal((await w.act(C, m.body.match.id, { action: 'join' })).status, 409);
});
