import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../lib/fakedb.mjs';
import { runRoute } from '../lib/http.mjs';
import { playerRoute, recoverRoute } from '../lib/players.mjs';
import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('../balls.js');

let n = 0; const ip = () => `10.0.0.${++n}`;
const create = (db, body, i = ip()) => runRoute(playerRoute, db, { method: 'POST', body, ip: i, query: {} });
const me = (db, key) => runRoute(playerRoute, db, { method: 'GET', key, ip: ip(), query: {}, body: {} });
const recover = (db, code, i = ip()) => runRoute(recoverRoute, db, { method: 'POST', body: { code }, ip: i, query: {} });

test('create player', async () => {
  const db = fakeDb();
  const r = await create(db, { adj: 'Swift', noun: 'Striker', num: 77 });
  assert.equal(r.status, 201);
  assert.deepEqual(r.body.player, { name: 'Swift Striker 77', num: 77, tag: null, av: null, w: 0, l: 0, d: 0, best: { target: 0, wood: 0 } });
  assert.match(r.body.recovery, /^[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$/);
  assert.ok(r.body.key.length >= 40);
});
test('name + number is unique', async () => {
  const db = fakeDb();
  await create(db, { adj: 'Swift', noun: 'Striker', num: 77 });
  const r = await create(db, { adj: 'Swift', noun: 'Striker', num: 77 });
  assert.deepEqual(r, { status: 409, body: { error: 'taken' } });
  assert.equal((await create(db, { adj: 'Swift', noun: 'Striker', num: 78 })).status, 201);
});
test('rejects words not on the lists and bad numbers', async () => {
  const db = fakeDb();
  for (const body of [{ adj: 'Poop', noun: 'Striker', num: 7 }, { adj: 'Swift', noun: 'Loser', num: 7 }, { adj: 'swift', noun: 'Striker', num: 7 }, {}])
    assert.deepEqual(await create(db, body), { status: 400, body: { error: 'bad_name' } });
  for (const num of [0, 100, 7.5, '7', null])
    assert.deepEqual(await create(db, { adj: 'Swift', noun: 'Striker', num }), { status: 400, body: { error: 'bad_number' } });
});
test('GET me needs the key', async () => {
  const db = fakeDb();
  const { body } = await create(db, { adj: 'Neon', noun: 'Golazo', num: 9 });
  assert.equal((await me(db, null)).status, 401);
  assert.equal((await me(db, 'wrong')).status, 401);
  const r = await me(db, body.key); assert.equal(r.status, 200); assert.equal(r.body.player.name, 'Neon Golazo 9');
});
test('recovery gives a new key and signs in one more device', async () => {
  const db = fakeDb();
  const { body } = await create(db, { adj: 'Neon', noun: 'Golazo', num: 9 });
  const r = await recover(db, body.recovery);
  assert.equal(r.status, 200); assert.equal(r.body.player.name, 'Neon Golazo 9'); assert.notEqual(r.body.key, body.key);
  assert.equal((await me(db, body.key)).status, 200);
  assert.equal((await me(db, r.body.key)).status, 200);
});
test('recovery code is case and dash tolerant; unknown code is 404', async () => {
  const db = fakeDb();
  const { body } = await create(db, { adj: 'Neon', noun: 'Golazo', num: 9 });
  assert.equal((await recover(db, body.recovery.toLowerCase().replace('-', ' '))).status, 200);
  assert.deepEqual(await recover(db, 'AAA-AAA'), { status: 404, body: { error: 'not_found' } });
  assert.equal((await recover(db, 42)).status, 404);
});
test('rate limits creation and recovery per ip', async () => {
  const db = fakeDb();
  for (let i = 1; i <= 30; i++) assert.equal((await create(db, { adj: 'Bold', noun: 'Boot', num: i }, '7.7.7.7')).status, 201);
  assert.equal((await create(db, { adj: 'Bold', noun: 'Boot', num: 31 }, '7.7.7.7')).status, 429);
  for (let i = 0; i < 10; i++) await recover(db, 'AAA-AAA', '8.8.8.8');
  assert.equal((await recover(db, 'AAA-AAA', '8.8.8.8')).status, 429);
});

const locker = (db, key, body) => runRoute(playerRoute, db, { method: 'POST', key, ip: ip(), query: {}, body: { action: 'locker', ...body } });
const getLocker = (db, key) => runRoute(playerRoute, db, { method: 'GET', key, ip: ip(), query: { locker: '1' }, body: {} });
test('locker: progress merges and the equipped ball must be unlocked', async () => {
  const db = fakeDb();
  const { body } = await create(db, { adj: 'Neon', noun: 'Golazo', num: 11 });
  let r = await getLocker(db, body.key);
  assert.deepEqual(r.body.locker, { p: { goals: 0, cur: 0, best: 0, modes: [], coach: false }, eq: { id: 'classic' } });
  r = await locker(db, body.key, { p: { goals: 4, cur: 4, best: 4, modes: ['cpu'] }, eq: { id: 'sun' } });
  assert.equal(r.body.locker.eq.id, 'classic');                       // 4 goals: Sol Sun is still locked
  r = await locker(db, body.key, { p: { goals: 12, cur: 1, best: 4, modes: ['wood'] }, eq: { id: 'sun' } });
  assert.deepEqual(r.body.locker.p.modes, ['cpu', 'wood']); assert.equal(r.body.locker.p.goals, 12);
  assert.equal(r.body.locker.eq.id, 'sun');
  r = await locker(db, body.key, { p: { goals: 3 } });                 // an older phone can't lower the count
  assert.equal(r.body.locker.p.goals, 12); assert.equal(r.body.locker.eq.id, 'sun');
  r = await locker(db, body.key, { eq: { id: 'coach' } });             // never on the weekly board: no coach ball
  assert.equal(r.body.locker.eq.id, 'sun'); assert.equal(r.body.locker.p.coach, false);
  assert.equal((await locker(db, null, {})).status, 401);
});

test('locker: the owner\'s own player (marked "not counted" on the stats page) has every ball', async () => {
  const db = fakeDb();
  const { body } = await create(db, { adj: 'Swift', noun: 'Striker', num: 12 });
  const me = await getLocker(db, body.key);
  assert.equal(me.body.locker.p.coach, false);
  const { authPlayer } = await import('../lib/util.mjs');
  await db.sadd('st:skip', (await authPlayer(db, body.key)).id);
  const r = await locker(db, body.key, { eq: { id: 'coach' } });
  assert.ok(['classic', 'sun', 'club', 'retro', 'custom', 'coach'].every(id => B.unlocked(id, r.body.locker.p)));
  assert.equal(r.body.locker.eq.id, 'coach');
});
