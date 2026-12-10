import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDb } from '../lib/fakedb.mjs';
import { runRoute } from '../lib/http.mjs';
import { playerRoute, recoverRoute } from '../lib/players.mjs';
import { recordScore } from '../lib/boards.mjs';
import { sha256 } from '../lib/util.mjs';

let n = 0; const ip = () => `10.1.0.${++n}`;
const create = (db, num = 9) => runRoute(playerRoute, db, { method: 'POST', body: { adj: 'Neon', noun: 'Golazo', num }, ip: ip(), query: {} });
const me = (db, key, query = {}) => runRoute(playerRoute, db, { method: 'GET', key, ip: ip(), query, body: {} });
const act = (db, key, body) => runRoute(playerRoute, db, { method: 'POST', key, ip: ip(), query: {}, body });
const recover = (db, code) => runRoute(recoverRoute, db, { method: 'POST', body: { code }, ip: ip(), query: {} });
const ok = async (db, key) => (await me(db, key)).status === 200;

test('using the code adds a device and keeps the others signed in', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const b = (await recover(db, body.recovery)).body.key;
  assert.ok(await ok(db, body.key)); assert.ok(await ok(db, b));
  assert.equal((await me(db, b, { profile: '1' })).body.devices, 2);
});

test('a 4th device signs out the oldest', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const k2 = (await recover(db, body.recovery)).body.key;
  const k3 = (await recover(db, body.recovery)).body.key;
  const k4 = (await recover(db, body.recovery)).body.key;
  assert.equal(await ok(db, body.key), false);
  for (const k of [k2, k3, k4]) assert.ok(await ok(db, k));
  assert.equal((await me(db, k4, { profile: '1' })).body.devices, 3);
});

test('profile shows the code, device count and this week ranks', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const id = await db.get(`pk:${sha256(body.key)}`);
  await recordScore(db, id, 'target', { hits: 7 });
  const r = await me(db, body.key, { profile: '1' });
  assert.equal(r.status, 200);
  assert.equal(r.body.code, body.recovery);
  assert.equal(r.body.devices, 1);
  assert.deepEqual(r.body.week, { target: 1, wood: null, h2h: null });
  assert.equal(r.body.player.name, 'Neon Golazo 9');
  assert.equal((await me(db, body.key)).body.code, undefined);   // only when asked for the profile
});

test('players from before this change still sign in and get a code to show', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const id = await db.get(`pk:${sha256(body.key)}`);
  const p = await db.get(`p:${id}`);
  p.kh = sha256(body.key); delete p.keys; delete p.rc; await db.set(`p:${id}`, p);   // the old shape
  assert.ok(await ok(db, body.key));
  const r = await me(db, body.key, { profile: '1' });
  assert.equal(r.body.devices, 1);
  assert.match(r.body.code, /^[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$/);
  assert.equal((await me(db, body.key, { profile: '1' })).body.code, r.body.code);   // same code next time
  assert.equal((await recover(db, r.body.code)).status, 200);
  assert.equal((await recover(db, body.recovery)).status, 200);                      // the old code still works
  assert.ok(await ok(db, body.key));                                                  // and nobody got signed out
});

test('sign out other devices keeps only this one and the same code', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const b = (await recover(db, body.recovery)).body.key;
  const r = await act(db, b, { action: 'signout_others' });
  assert.equal(r.status, 200); assert.equal(r.body.devices, 1);
  assert.equal(await ok(db, body.key), false); assert.ok(await ok(db, b));
  assert.equal((await recover(db, body.recovery)).status, 200);
});

test('sign out of this device leaves the others signed in', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const b = (await recover(db, body.recovery)).body.key;
  assert.equal((await act(db, b, { action: 'signout' })).status, 200);
  assert.equal(await ok(db, b), false); assert.ok(await ok(db, body.key));
  assert.equal((await act(db, b, { action: 'signout' })).status, 401);
});
