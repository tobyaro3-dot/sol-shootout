import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world } from './helpers.mjs';
import { fakeDb } from '../lib/fakedb.mjs';
import { runRoute } from '../lib/http.mjs';
import { playerRoute } from '../lib/players.mjs';
import { listRoute } from '../lib/matches.mjs';

test('vercel bundles rules.js with the functions', () => {
  const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
  assert.equal(v.functions?.['api/*.mjs']?.includeFiles, 'rules.js');
  for (const f of ['lib/players.mjs', 'lib/matches.mjs'])
    assert.match(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /const require = createRequire\(import\.meta\.url\);/);
});

test('a seeded round can only be started once; starting again counts as a zero', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7);
  const { id } = (await w.create(A, { mode: 'target', coach: 'ethan' })).body.match;
  assert.deepEqual(await w.act(A, id, { action: 'result', result: { hits: 3, shots: 4, score: 3 } }), { status: 409, body: { error: 'not_started' } });
  assert.equal((await w.act(A, id, { action: 'start' })).status, 200);
  const again = await w.act(A, id, { action: 'start' });
  assert.equal(again.status, 409); assert.equal(again.body.error, 'already_played');
  const v = (await w.get(A, id)).body.match;
  assert.deepEqual(v.results[0], { hits: 0, shots: 0, score: 0 }); assert.equal(v.yourTurn, false);
  assert.equal((await w.act(A, id, { action: 'result', result: { hits: 9, shots: 9, score: 9 } })).status, 409);
});
test('a restarted woodwork round counts as out of lives at the first post', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7);
  const { id } = (await w.create(A, { mode: 'wood' })).body.match;
  await w.act(A, id, { action: 'start' }); await w.act(A, id, { action: 'start' });
  assert.deepEqual((await w.get(A, id)).body.match.results[0], { finished: false, prog: 0, shots: 3 });
});

let n = 0;
const create = (db, body, ip) => runRoute(playerRoute, db, { method: 'POST', body, ip, query: {} });
test('only new players count toward the per-address limit, and a team can join from one wifi', async () => {
  const db = fakeDb();
  assert.equal((await create(db, { adj: 'Bold', noun: 'Boot', num: 1 }, 'club')).status, 201);
  for (let i = 0; i < 10; i++) assert.equal((await create(db, { adj: 'Bold', noun: 'Boot', num: 1 }, 'club')).status, 409);
  for (let i = 2; i <= 30; i++) assert.equal((await create(db, { adj: 'Bold', noun: 'Boot', num: i }, 'club')).status, 201, `player ${i}`);
  const r = await create(db, { adj: 'Bold', noun: 'Boot', num: 31 }, 'club');
  assert.equal(r.status, 429);
  assert.equal((await create(db, { adj: 'Bold', noun: 'Boot', num: 31 }, 'home')).status, 201); // the refused name wasn't left claimed
});

test('the match list does not look up every player', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  for (let i = 0; i < 5; i++) { const { id } = (await w.create(A, { mode: 'wood' })).body.match; await w.act(B, id, { action: 'join' }); }
  let gets = 0; const real = w.db.get; w.db.get = k => { gets++; return real(k); };
  const r = await runRoute(listRoute, w.db, { method: 'GET', key: A.key, body: {}, query: {}, ip: 'x' });
  w.db.get = real;
  assert.equal(r.body.matches.length, 5);
  assert.deepEqual(r.body.matches[0].players, [{ name: 'Swift Striker 7' }, { name: 'Neon Golazo 9' }]);
  assert.ok(gets <= 5 + 2, `${gets} gets`);
});
