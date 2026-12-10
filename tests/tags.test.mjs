import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { playerRoute } from '../lib/players.mjs';
import { listRoute } from '../lib/matches.mjs';
import { cleanTag } from '../lib/tagfilter.mjs';

const setTag = (w, p, first, initial) => runRoute(playerRoute, w.db, { method: 'POST', key: p.key, body: { action: 'tag', first, initial }, query: {}, ip: 'x' });

test('cleanTag formats first name + last initial', () => {
  assert.equal(cleanTag('marcus', 'l'), 'Marcus L.');
  assert.equal(cleanTag('  MARCUS ', 'L'), 'Marcus L.');
  assert.equal(cleanTag('Mary-Kate', 'o'), 'Mary-Kate O.');
  assert.equal(cleanTag('Cassandra', 'b'), 'Cassandra B.');      // names that contain a rude word inside are fine
  assert.equal(cleanTag('Dick', 's'), 'Dick S.');                  // real names that collide stay allowed
});
test('cleanTag refuses bad words, disguised ones, digits and wrong shapes', () => {
  for (const [f, i] of [['shit', 'a'], ['Sh1t', 'a'], ['f.u.c.k', 'a'], ['fuuuck', 'a'], ['B1tch', 'x'], ['Marcus2', 'l'], ['Marcus', 'ab'], ['Marcus', '1'], ['', 'l'], ['A', 'l'], ['Bartholomewsmith', 'l'], ['snapchat', 'm'], [null, 'l'], ['Marcus', null]])
    assert.equal(cleanTag(f, i), null, `${f} ${i}`);
});

test('a player can add, change and remove their name tag', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7);
  const r = await setTag(w, A, 'marcus', 'l');
  assert.equal(r.status, 200); assert.equal(r.body.player.tag, 'Marcus L.');
  assert.equal((await w.me(A)).tag, 'Marcus L.');
  assert.deepEqual(await setTag(w, A, 'shit', 'x'), { status: 400, body: { error: 'bad_tag' } });
  assert.equal((await w.me(A)).tag, 'Marcus L.');
  assert.equal((await setTag(w, A, null, null)).body.player.tag, null);
  assert.equal((await runRoute(playerRoute, w.db, { method: 'POST', key: 'nope', body: { action: 'tag', first: 'a', initial: 'b' }, query: {}, ip: 'x' })).status, 401);
});

test('only the two players in a match see each other’s tags', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9), C = await w.player('Bold', 'Boot', 3);
  await setTag(w, A, 'Marcus', 'L'); await setTag(w, B, 'Ava', 'R');
  const { id } = (await w.create(A, { mode: 'wood' })).body.match;
  await w.act(B, id, { action: 'join' });
  assert.deepEqual((await w.get(A, id)).body.match.players, [{ name: 'Swift Striker 7', tag: 'Marcus L.' }, { name: 'Neon Golazo 9', tag: 'Ava R.' }]);
  assert.equal((await w.get(B, id)).body.match.players[0].tag, 'Marcus L.');
  for (const viewer of [C, null]) {
    const ps = (await w.get(viewer, id)).body.match.players;
    assert.deepEqual(ps, [{ name: 'Swift Striker 7' }, { name: 'Neon Golazo 9' }]);
  }
});

test('changing your tag updates the matches you are already in', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const { id } = (await w.create(A, { mode: 'wood' })).body.match;
  await w.act(B, id, { action: 'join' });
  assert.equal((await w.get(B, id)).body.match.players[0].tag, undefined);
  await setTag(w, A, 'Marcus', 'L');
  assert.equal((await w.get(B, id)).body.match.players[0].tag, 'Marcus L.');
  const list = await runRoute(listRoute, w.db, { method: 'GET', key: B.key, body: {}, query: {}, ip: 'x' });
  assert.equal(list.body.matches[0].players[0].tag, 'Marcus L.');
});
