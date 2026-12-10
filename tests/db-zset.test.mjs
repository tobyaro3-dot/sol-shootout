import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../lib/fakedb.mjs';

test('zadd gt/lt only replace when better', async () => {
  const db = fakeDb();
  await db.zadd('a', 5, 'x', { gt: true }); await db.zadd('a', 3, 'x', { gt: true });
  assert.equal(await db.zscore('a', 'x'), 5);
  await db.zadd('b', 5, 'x', { lt: true }); await db.zadd('b', 3, 'x', { lt: true });
  assert.equal(await db.zscore('b', 'x'), 3);
  await db.zadd('b', 9, 'x'); assert.equal(await db.zscore('b', 'x'), 9);
  assert.equal(await db.zscore('b', 'nope'), null);
});
test('zrange, zrank, zcard, zmscore', async () => {
  const db = fakeDb();
  await db.zadd('z', 1, 'a'); await db.zadd('z', 3, 'b'); await db.zadd('z', 2, 'c'); await db.zadd('z', 3, 'd');
  assert.deepEqual(await db.zrange('z', 0, 1, { rev: true }), [{ member: 'd', score: 3 }, { member: 'b', score: 3 }]);
  assert.deepEqual((await db.zrange('z', 0, -1)).map(r => r.member), ['a', 'c', 'b', 'd']);
  assert.equal(await db.zrank('z', 'a'), 0);
  assert.equal(await db.zrank('z', 'd', { rev: true }), 0);
  assert.equal(await db.zrank('z', 'zz'), null);
  assert.equal(await db.zcard('z'), 4); assert.equal(await db.zcard('none'), 0);
  assert.deepEqual(await db.zmscore('z', ['a', 'nope', 'b']), [1, null, 3]);
  assert.deepEqual(await db.zrange('none', 0, 5), []);
});
test('hashes and sismember', async () => {
  const db = fakeDb();
  await db.hset('h', 'a', 'Swift Striker 7'); await db.hset('h', 'b', '');
  assert.deepEqual(await db.hmget('h', ['a', 'b', 'c']), ['Swift Striker 7', '', null]);
  assert.deepEqual(await db.hmget('none', ['a']), [null]);
  await db.sadd('s', 'x');
  assert.equal(await db.sismember('s', 'x'), true); assert.equal(await db.sismember('s', 'y'), false);
});
test('zsets expire', async () => {
  let now = 0; const db = fakeDb({ now: () => now });
  await db.zadd('z', 1, 'a'); await db.expire('z', 10);
  now = 11000; assert.equal(await db.zcard('z'), 0);
});
