import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { runRoute } from '../lib/http.mjs';
import { pushRoute, setSender } from '../lib/push.mjs';

process.env.VAPID_PUBLIC_KEY = 'pub-key-for-tests';
process.env.VAPID_PRIVATE_KEY = 'priv-key-for-tests';

const sub = n => ({ endpoint: `https://web.push.apple.com/send/${n}`, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } });
const push = (w, p, method, body) => runRoute(pushRoute, w.db, { method, key: p && p.key, body: body || {}, query: {}, ip: 'x' });
function capture() { const sent = []; setSender(async (s, payload) => { sent.push({ to: s.endpoint, ...JSON.parse(payload) }); }); return sent; }

test('the public key is handed out; turning alerts on needs a player and a real subscription', async () => {
  const w = world(); const A = await w.player();
  assert.deepEqual((await push(w, null, 'GET')).body, { key: 'pub-key-for-tests' });
  assert.equal((await push(w, null, 'POST', { sub: sub(1) })).status, 401);
  for (const bad of [null, {}, { endpoint: 'http://web.push.apple.com/a', keys: sub(1).keys }, { endpoint: 'https://evil.example.com/a', keys: sub(1).keys }, { endpoint: 'https://web.push.apple.com.evil.com/a', keys: sub(1).keys }, { endpoint: 'https://web.push.apple.com:8443/a', keys: sub(1).keys }, { endpoint: 'https://web.push.apple.com/' + 'a'.repeat(900), keys: sub(1).keys }, { endpoint: 'https://web.push.apple.com/a', keys: {} }])
    assert.equal((await push(w, A, 'POST', { sub: bad })).status, 400);
  assert.equal((await push(w, A, 'POST', { sub: sub(1) })).status, 200);
});

test('your turn: the other player gets an alert that opens the match', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const sent = capture();
  await push(w, A, 'POST', { sub: sub('a') });
  const id = (await w.create(A, { mode: 'pen' })).body.match.id;
  await w.act(A, id, { action: 'shot', x: -2.3, p: .36 });           // nobody has the seat yet: no one to alert
  await w.act(B, id, { action: 'dive', x: 2.2, y: 1.2 });            // B takes the seat; still B's turn (to shoot)
  assert.equal(sent.length, 0);
  await w.act(B, id, { action: 'shot', x: 4.2, p: .3 });
  assert.deepEqual(sent, [{ to: sub('a').endpoint, title: 'Your turn!', body: 'Neon Golazo 9 took their shot in Penalties.', url: `/m/${id}`, tag: `m:${id}` }]);
});

test('a direct challenge alerts your friend; alerts can be turned off', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const ia = await w.id(A), ib = await w.id(B);
  await w.db.sadd(`fr:${ia}`, ib); await w.db.sadd(`fr:${ib}`, ia);
  const sent = capture();
  await push(w, B, 'POST', { sub: sub('b') });
  const m = (await w.create(A, { mode: 'wood', to: ib })).body.match;
  assert.deepEqual(sent.map(s => [s.title, s.body]), [['Your turn!', 'Swift Striker 7 challenged you to Woodwork.']]);
  assert.equal((await push(w, B, 'POST', { action: 'off', endpoint: sub('b').endpoint })).status, 200);
  await w.play(A, m.id, { finished: true, prog: 3, shots: 5 });
  assert.equal(sent.length, 1);
});

test('dead subscriptions are dropped, and a broken push service never breaks the game', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  await push(w, A, 'POST', { sub: sub('gone') }); await push(w, A, 'POST', { sub: sub('down') });
  const tried = [];
  setSender(async s => { tried.push(s.endpoint); if (s.endpoint.endsWith('gone')) { const e = new Error('gone'); e.statusCode = 410; throw e; } throw new Error('network'); });
  const id = (await w.create(A, { mode: 'pen' })).body.match.id;
  await w.act(A, id, { action: 'shot', x: -2.3, p: .36 }); await w.act(B, id, { action: 'dive', x: 2.2, y: 1.2 });
  const r = await w.act(B, id, { action: 'shot', x: 4.2, p: .3 });
  assert.equal(r.status, 200);
  assert.equal(tried.length, 2);
  const left = await w.db.hgetall(`ps:${await w.id(A)}`);
  assert.deepEqual(Object.keys(left), [sub('down').endpoint]);
});

test('at most 5 devices get alerts; the newest replace the oldest', async () => {
  const w = world(); const A = await w.player();
  for (let i = 0; i < 7; i++) await push(w, A, 'POST', { sub: sub(i) });
  const left = Object.keys(await w.db.hgetall(`ps:${await w.id(A)}`)).sort();
  assert.deepEqual(left, [2, 3, 4, 5, 6].map(i => sub(i).endpoint).sort());
});

test('with no keys set up, alerts are simply off', async () => {
  const w = world(); const A = await w.player();
  const keep = process.env.VAPID_PUBLIC_KEY; delete process.env.VAPID_PUBLIC_KEY;
  try {
    assert.deepEqual((await push(w, null, 'GET')).body, { key: null });
    assert.equal((await push(w, A, 'POST', { sub: sub(1) })).status, 503);
  } finally { process.env.VAPID_PUBLIC_KEY = keep; }
});

test('Target/Woodwork: your friend played their round, then full time', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const sent = capture();
  await push(w, A, 'POST', { sub: sub('a') }); await push(w, B, 'POST', { sub: sub('b') });
  const id = (await w.create(A, { mode: 'wood' })).body.match.id;
  await w.act(B, id, { action: 'join' });
  await w.play(A, id, { finished: true, prog: 3, shots: 5 });
  assert.deepEqual(sent.map(s => [s.to.slice(-1), s.title, s.body]), [['b', 'Your turn!', 'Swift Striker 7 played their Woodwork round. Your go!']]);
  await w.play(B, id, { finished: true, prog: 3, shots: 7 });
  assert.deepEqual(sent.slice(1).map(s => [s.to.slice(-1), s.title, s.body]), [['a', 'Full time!', 'Your Woodwork match with Neon Golazo 9 is over. See who won.']]);
});

/* review fixes */
test('a signed-out device gets no more alerts', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const sent = capture();
  const { playerRoute } = await import('../lib/players.mjs');
  const { recoverRoute } = await import('../lib/players.mjs');
  const code = (await runRoute(playerRoute, w.db, { method: 'GET', key: B.key, body: {}, query: { profile: '1' }, ip: 'x' })).body.code;
  const B2 = { key: (await runRoute(recoverRoute, w.db, { method: 'POST', body: { code }, query: {}, ip: 'y' })).body.key };
  await push(w, B2, 'POST', { sub: sub('friendphone') });
  await runRoute(playerRoute, w.db, { method: 'POST', key: B.key, body: { action: 'signout_others' }, query: {}, ip: 'x' });
  const id = (await w.create(A, { mode: 'pen' })).body.match.id;
  await w.act(A, id, { action: 'shot', x: -2.3, p: .36 }); await w.act(B, id, { action: 'dive', x: 2.2, y: 1.2 });
  await w.act(A, id, { action: 'dive', x: 2.2, y: 1.2 }).catch(() => {});
  await w.act(B, id, { action: 'shot', x: 4.2, p: .3 });
  await w.act(A, id, { action: 'dive', x: 2.2, y: 1.2 }); await w.act(A, id, { action: 'shot', x: -2.3, p: .36 });
  assert.equal(sent.filter(s => s.to.endsWith('friendphone')).length, 0);
});

test('subscribing a device under a new player moves it off the old one', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), C = await w.player('Bold', 'Boot', 3);
  await push(w, A, 'POST', { sub: sub('tablet') });
  await push(w, C, 'POST', { sub: sub('tablet') });
  assert.equal(await w.db.hgetall(`ps:${await w.id(A)}`), null);
  assert.ok((await w.db.hgetall(`ps:${await w.id(C)}`))[sub('tablet').endpoint]);
});

test('malformed keys are refused; rejected and expired subscriptions are dropped', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  assert.equal((await push(w, A, 'POST', { sub: { endpoint: sub(1).endpoint, keys: { p256dh: 'x', auth: 'y' } } })).status, 400);
  await push(w, A, 'POST', { sub: sub('bad') });
  setSender(async () => { const e = new Error('forbidden'); e.statusCode = 403; throw e; });
  const id = (await w.create(A, { mode: 'pen' })).body.match.id;
  await w.act(A, id, { action: 'shot', x: -2.3, p: .36 }); await w.act(B, id, { action: 'dive', x: 2.2, y: 1.2 }); await w.act(B, id, { action: 'shot', x: 4.2, p: .3 });
  assert.equal(await w.db.hgetall(`ps:${await w.id(A)}`), null);
});

test('challenge alerts to the same friend are limited', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const ia = await w.id(A), ib = await w.id(B);
  await w.db.sadd(`fr:${ia}`, ib); await w.db.sadd(`fr:${ib}`, ia);
  const sent = capture();
  await push(w, B, 'POST', { sub: sub('b') });
  for (let i = 0; i < 6; i++) await w.create(A, { mode: 'wood', to: ib });
  assert.equal(sent.length, 3);
});

test('restarting a round (which counts as a zero) still tells the other player', async () => {
  const w = world(); const A = await w.player('Swift', 'Striker', 7), B = await w.player('Neon', 'Golazo', 9);
  const sent = capture();
  await push(w, B, 'POST', { sub: sub('b') });
  const id = (await w.create(A, { mode: 'wood' })).body.match.id;
  await w.act(B, id, { action: 'join' });
  await w.act(A, id, { action: 'start' });
  assert.equal((await w.act(A, id, { action: 'start' })).status, 409);    // started again: counts as a zero
  assert.deepEqual(sent.map(s => s.body), ['Swift Striker 7 played their Woodwork round. Your go!']);
});
