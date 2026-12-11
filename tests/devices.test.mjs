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
  assert.deepEqual(r.body.week, { target: 1, wood: null, pen: null });
  assert.equal(r.body.player.name, 'Neon Golazo 9');
  assert.equal((await me(db, body.key)).body.code, undefined);   // only when asked for the profile
});

test('players from before this change still sign in and get a code to show', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const id = await db.get(`pk:${sha256(body.key)}`);
  const p = await db.get(`p:${id}`);
  p.kh = sha256(body.key); await db.set(`p:${id}`, p); await db.del(`pkeys:${id}`); await db.del(`prc:${id}`);   // the old shape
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

/* review fixes: signed-in devices live in their own list, so a stale copy of the player can't hide one */
const live = async (db, keys) => (await Promise.all(keys.map(k => ok(db, k)))).filter(Boolean).length;

test('two sign-ins at the same moment are both listed and both can be signed out', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const [r1, r2] = await Promise.all([recover(db, body.recovery), recover(db, body.recovery)]);
  const keys = [body.key, r1.body.key, r2.body.key];
  assert.equal((await me(db, body.key, { profile: '1' })).body.devices, await live(db, keys));
  await act(db, body.key, { action: 'signout_others' });
  assert.equal(await live(db, keys), 1);
});

test('a stale copy of the player saved after a sign-in does not hide the new device', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const id = await db.get(`pk:${sha256(body.key)}`), stale = await db.get(`p:${id}`);
  const b = (await recover(db, body.recovery)).body.key;
  await db.set(`p:${id}`, stale);                       // e.g. a round save that loaded the player earlier
  assert.equal((await me(db, b, { profile: '1' })).body.devices, 2);
  await act(db, body.key, { action: 'signout_others' });
  assert.equal(await ok(db, b), false);
});

test('an old-shape player stays signed in, and signing out really signs out', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const id = await db.get(`pk:${sha256(body.key)}`), p = await db.get(`p:${id}`);
  await db.del(`pkeys:${id}`); p.kh = sha256(body.key); await db.set(`p:${id}`, p);   // as saved before this change
  assert.ok(await ok(db, body.key));
  const b = (await recover(db, body.recovery)).body.key;
  await db.set(`p:${id}`, p);                           // stale old-shape write after the move
  assert.equal((await act(db, b, { action: 'signout' })).status, 200);
  assert.equal(await ok(db, b), false);
  assert.ok(await ok(db, body.key));
});

test('a key that is not on the player list does not sign in', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const id = await db.get(`pk:${sha256(body.key)}`);
  await db.set(`pk:${sha256('forged-or-orphaned')}`, id);
  assert.equal(await ok(db, 'forged-or-orphaned'), false);
});

test('showing the code twice at once still gives one code', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const id = await db.get(`pk:${sha256(body.key)}`);
  await db.del(`prc:${id}`);                            // a player from before codes were kept
  const [a, b] = await Promise.all([me(db, body.key, { profile: '1' }), me(db, body.key, { profile: '1' })]);
  assert.equal(a.body.code, b.body.code);
  assert.equal((await me(db, body.key, { profile: '1' })).body.code, a.body.code);
});

test('get a new code: the new one works, every old one stops working, devices stay signed in', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const id = await db.get(`pk:${sha256(body.key)}`);
  await db.del(`prc:${id}`);                                    // a player from before codes were kept...
  const second = (await me(db, body.key, { profile: '1' })).body.code;   // ...so they got a second code
  const r = await act(db, body.key, { action: 'newcode' });
  assert.equal(r.status, 200);
  assert.match(r.body.code, /^[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}$/);
  assert.equal((await me(db, body.key, { profile: '1' })).body.code, r.body.code);
  assert.equal((await recover(db, body.recovery)).status, 404);   // the original
  assert.equal((await recover(db, second)).status, 404);          // and the one shown before
  assert.equal((await recover(db, r.body.code)).status, 200);
  assert.ok(await ok(db, body.key));
});

test('get a new code is limited to a few times an hour', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  for (let i = 0; i < 5; i++) assert.equal((await act(db, body.key, { action: 'newcode' })).status, 200);
  assert.equal((await act(db, body.key, { action: 'newcode' })).status, 429);
});

/* review fixes for Get a new code */
test('two "Get a new code" taps at once still leave one working code', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  const b = (await recover(db, body.recovery)).body.key;
  const rs = await Promise.all([act(db, body.key, { action: 'newcode' }), act(db, b, { action: 'newcode' })]);
  const shown = (await me(db, body.key, { profile: '1' })).body.code;
  assert.equal((await recover(db, shown)).status, 200);
  for (const r of rs) if (r.status === 200 && r.body.code !== shown) assert.equal((await recover(db, r.body.code)).status, 404);
  assert.ok(rs.some(r => r.status === 200));
});

test('after the first new code, the next ones do not walk the whole database', async () => {
  const db = fakeDb();
  const { body } = await create(db);
  await act(db, body.key, { action: 'newcode' });
  let scans = 0; const scan = db.scan; db.scan = async m => { scans++; return scan(m); };
  const r = await act(db, body.key, { action: 'newcode' });
  assert.equal(r.status, 200); assert.equal(scans, 0);
  assert.equal((await recover(db, r.body.code)).status, 200);
});
