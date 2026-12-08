import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../lib/fakedb.mjs';
import { HttpError, newRecovery, newKey, newId, rateLimit, authPlayer } from '../lib/util.mjs';

test('fakeDb set nx and ex', async () => {
  let now = 1000; const db = fakeDb({ now: () => now });
  assert.equal(await db.set('a', {v:1}, { nx: true }), true);
  assert.equal(await db.set('a', {v:2}, { nx: true }), false);
  assert.deepEqual(await db.get('a'), {v:1});
  await db.set('b', 'x', { ex: 10 });
  now += 9000; assert.equal(await db.get('b'), 'x');
  now += 2000; assert.equal(await db.get('b'), null);
  assert.equal(await db.get('nope'), null);
});
test('fakeDb counters and sets', async () => {
  const db = fakeDb();
  assert.equal(await db.incr('c'), 1); assert.equal(await db.incr('c'), 2);
  await db.sadd('s', 'a'); await db.sadd('s', 'b'); await db.sadd('s', 'a');
  assert.deepEqual((await db.smembers('s')).sort(), ['a','b']);
  await db.srem('s', 'a'); assert.deepEqual(await db.smembers('s'), ['b']);
  await db.del('c'); assert.equal(await db.get('c'), null);
});
test('fakeDb returns copies, not live objects', async () => {
  const db = fakeDb(); const o = {n:1}; await db.set('o', o); o.n = 2;
  const g = await db.get('o'); g.n = 3; assert.deepEqual(await db.get('o'), {n:1});
});
test('ids', () => {
  assert.match(newRecovery(), /^[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$/);
  assert.match(newId(6), /^[A-HJKMNP-Z2-9]{6}$/);
  assert.ok(newKey().length >= 40); assert.notEqual(newKey(), newKey());
});
test('rateLimit', async () => {
  const db = fakeDb();
  for (let i = 0; i < 3; i++) await rateLimit(db, 'x', 'me', 3, 60);
  await assert.rejects(rateLimit(db, 'x', 'me', 3, 60), e => e instanceof HttpError && e.status === 429 && e.code === 'slow_down');
  await rateLimit(db, 'x', 'someone-else', 3, 60);
});
test('authPlayer rejects unknown keys', async () => {
  const db = fakeDb();
  await assert.rejects(authPlayer(db, 'nope'), e => e.status === 401 && e.code === 'no_player');
  await assert.rejects(authPlayer(db, undefined), e => e.status === 401);
});

import { runRoute, toReq } from '../lib/http.mjs';
test('runRoute maps HttpError and crashes to JSON', async () => {
  assert.deepEqual(await runRoute(async () => { throw new HttpError(409, 'taken'); }, null, {}), { status: 409, body: { error: 'taken' } });
  const orig = console.error; console.error = () => {};
  assert.deepEqual(await runRoute(async () => { throw new Error('boom'); }, null, {}), { status: 500, body: { error: 'server' } });
  console.error = orig;
});
test('toReq reads key, ip, query and body', () => {
  const r = toReq({ method: 'POST', url: '/api/match?id=ABC', headers: { 'x-player-key': 'k', 'x-forwarded-for': '9.9.9.9, 1.1.1.1' }, body: '{"a":1}' });
  assert.deepEqual(r, { method: 'POST', query: { id: 'ABC' }, body: { a: 1 }, key: 'k', ip: '9.9.9.9' });
  assert.deepEqual(toReq({ method: 'GET', url: '/', headers: {}, body: 'not json' }).body, {});
});
