// Head 2 Head matches. Target/Woodwork: both players play the same seeded round and the better result wins.
// Penalties: turn by turn; the server decides every goal with the shared rules.
import { createRequire } from 'node:module';
import { randomInt } from 'node:crypto';
import { HttpError, newId, rateLimit, authPlayer, sha256, withLock, devFast } from './util.mjs';
import { recordResult, recordBest } from './players.mjs';
import { recordScore, recordWin } from './boards.mjs';
import { notify } from './push.mjs';
import { later } from './util.mjs';
import { track, seen } from './stats.mjs';

const MODE_NAME = { pen: 'Penalties', wood: 'Woodwork', target: 'Target' };
/* the alert for the other player after a move, if the move handed them the turn or ended the match */
async function alertOther(db, m, me, wasTheirTurn, wasDone) {
  const seat = m.seats.indexOf(me.id), other = m.seats[1 - seat]; if (seat < 0 || !other) return null;
  const msg = (title, body) => ({ to: other, msg: { title, body, url: `/m/${m.id}`, tag: `m:${m.id}` } });
  if (m.status === 'done' && !wasDone) return msg('Full time!', `Your ${MODE_NAME[m.mode]} match with ${me.name} is over. See who won.`);
  if (m.mode === 'pen') { if (!wasTheirTurn && (await viewMatch(db, m, other)).yourTurn) return msg('Your turn!', `${me.name} took their shot in Penalties.`); return null; }
  if (m.results[seat] && m.results[1 - seat] === null && wasTheirTurn !== 'played') return msg('Your turn!', `${me.name} played their ${MODE_NAME[m.mode]} round. Your go!`);
  return null;
}
/* sent after the match lock is released, so a slow push service never holds up a move */
const sendAlert = (db, a) => a ? later(notify(db, a.to, a.msg)) : null;
/* a few challenge alerts an hour from one friend to another, so nobody can buzz a phone nonstop */
async function alertOk(db, from, to) { const k = `rl:alert:${from}:${to}:${Math.floor(Date.now() / 3600000)}`; const n = await db.incr(k); if (n === 1) await db.expire(k, 3600); return n <= 3; }
import { areFriends } from './friends.mjs';
const require = createRequire(import.meta.url);
const R = require('../rules.js');

export const TTL = 604800; // 7 days, refreshed on every write
const MODES = ['pen', 'target', 'wood'], COACHES = ['giancarlo', 'ethan', 'colin'];

async function viewerId(db, key) {
  if (!key) return null;
  try { return (await authPlayer(db, key)).id; } catch (e) { if (e.status === 401) return null; throw e; }   // a signed-out device views as a stranger
}
async function load(db, id) {
  const m = typeof id === 'string' && /^[A-Z0-9]{4,10}$/.test(id) ? await db.get(`m:${id}`) : null;
  if (!m) throw new HttpError(404, 'gone');
  return m;
}
const save = (db, m) => { m.updated = Date.now(); return db.set(`m:${m.id}`, m, { ex: TTL }); };

/* whose move is it in a penalty match, and what move */
export function penTurn(m) {
  if (m.status === 'done') return null;
  if (m.pending) return { seat: 1 - m.pending.by, action: 'dive' };
  return { seat: m.kicks[0].length <= m.kicks[1].length ? 0 : 1, action: 'shot' };
}

/* single-match responses also say whether the opponent is already your friend (list views skip this) */
async function withFriend(db, v, m, vid) {
  const opp = v.you === null ? null : m.seats[1 - v.you];
  v.oppFriend = !!(opp && await areFriends(db, vid, opp));
  v.oppAsked = !!(opp && m.addReq && m.addReq[1 - v.you]);
  v.youAsked = !!(opp && m.addReq && m.addReq[v.you]);
  return v;
}

export async function viewMatch(db, m, vid) {
  const you = m.seats[0] === vid ? 0 : m.seats[1] && m.seats[1] === vid ? 1 : null;
  const names = m.names || [null, null];
  const tags = you !== null && m.tags ? m.tags : [null, null]; // tags only for the two players in the match
  const players = m.seats.map((id, i) => id && names[i] ? (tags[i] ? { name: names[i], tag: tags[i] } : { name: names[i] }) : null);
  if (m.mode === 'pen') { const { ballOf } = await import('./players.mjs'); for (let i = 0; i < 2; i++) if (players[i]) players[i].ball = await ballOf(db, m.seats[i]); }   // each kicker's ball, seen by both
  let yourTurn = false, incoming = false;
  if (m.status !== 'done') {
    if (m.mode === 'pen') {
      const t = penTurn(m);
      const mySeat = you ?? (m.seats[1] ? null : 1); // an outsider may take the empty seat by diving
      if (mySeat !== null && t.seat === mySeat) { yourTurn = true; incoming = t.action === 'dive'; }
    } else if (you !== null) yourTurn = m.results[you] === null;
  }
  return { id: m.id, mode: m.mode, coach: m.coach, seed: m.seed, status: m.status, players, you, yourTurn, results: m.results, kicks: m.kicks, incoming, winner: m.winner, last: you !== null && m.last || null, link: `/m/${m.id}` };
}

export { withLock };

async function finish(db, m, winner) {
  m.status = 'done'; m.winner = winner;
  await track(db, 'match_done', null);
  const [a, b] = m.seats;
  if (winner === -1) { await recordResult(db, a, 'd'); await recordResult(db, b, 'd'); }
  else { await recordResult(db, m.seats[winner], 'w'); await recordResult(db, m.seats[1 - winner], 'l'); if (m.mode === 'pen') await recordWin(db, m.seats[winner], m.seats[1 - winner]); }
}

async function join(db, m, pid) {
  if (m.seats[0] === pid) throw new HttpError(409, 'own_match');
  if (m.seats[1] && m.seats[1] !== pid) throw new HttpError(409, 'full');
  if (!m.seats[1]) { const p = await db.get(`p:${pid}`); m.seats[1] = pid; m.names = [m.names[0], p ? p.name : null]; m.tags = [(m.tags || [])[0] || null, p && p.tag || null]; m.status = 'active'; await db.sadd(`pm:${pid}`, m.id); }
}

async function seededResult(db, m, pid, result, forfeit) {
  const seat = m.seats.indexOf(pid);
  if (seat < 0 || m.results[seat] !== null || m.status === 'done') throw new HttpError(409, 'not_your_turn');
  if (!m.started[seat]) throw new HttpError(409, 'not_started');
  const at = (m.startedAt || [])[seat];
  if (!forfeit && !devFast() && at != null && Date.now() - at < R.minRoundMs(m.mode, result)) throw new HttpError(400, 'too_fast');
  const ok = m.mode === 'target' ? R.validTarget(result) : R.validWood(result);
  if (!ok) throw new HttpError(400, 'bad_result');
  const r = m.mode === 'target' ? { hits: result.hits, shots: result.shots, score: result.score } : { finished: result.finished, prog: result.prog, shots: result.shots };
  m.results[seat] = r;
  await recordBest(db, pid, m.mode, r);
  await recordScore(db, pid, m.mode, r);
  if (m.results[0] && m.results[1]) {
    const c = (m.mode === 'target' ? R.cmpTarget : R.cmpWood)(m.results[0], m.results[1]);
    await finish(db, m, c > 0 ? 0 : c < 0 ? 1 : -1);
  }
}

/* a seeded round is played once: starting it again (restart, reload) counts as a zero */
const ZERO = { target: { hits: 0, shots: 0, score: 0 }, wood: { finished: false, prog: 0, shots: 3 } };
async function seededStart(db, m, pid) {
  const seat = m.seats.indexOf(pid);
  if (seat < 0 || m.results[seat] !== null || m.status === 'done') throw new HttpError(409, 'not_your_turn');
  if (!m.started[seat]) { m.started[seat] = true; m.startedAt = m.startedAt || [null, null]; m.startedAt[seat] = Date.now(); return false; }
  await seededResult(db, m, pid, ZERO[m.mode], true);
  return true;
}

/* penalty moves */
async function penShot(db, m, pid, body) {
  const t = penTurn(m);
  if (!t || t.action !== 'shot' || m.seats[t.seat] !== pid) throw new HttpError(409, 'not_your_turn');
  const s = R.clampShot(body);
  m.pending = { by: t.seat, x: s.x, p: s.p };
}
async function penDive(db, m, pid, body) {
  const t = penTurn(m);
  if (!t || t.action !== 'dive') throw new HttpError(409, 'not_your_turn');
  if (!m.seats[t.seat]) { if (m.seats[0] === pid) throw new HttpError(409, 'not_your_turn'); await join(db, m, pid); }
  if (m.seats[t.seat] !== pid) throw new HttpError(409, m.seats[1] && !m.seats.includes(pid) ? 'full' : 'not_your_turn');
  const { by, x, p } = m.pending, k = R.clampKeep(body);
  const goal = !!R.outcome(R.makeShot(x, p), k).goal;
  m.kicks[by].push(goal); m.pending = null;
  // kept so the shooter can watch a replay: their shot against the keeper's real dive
  m.last = { by, x, p, k: { x: k.x, y: k.y }, goal, n: m.kicks[0].length + m.kicks[1].length };
  const w = R.penWinner(m.kicks[0], m.kicks[1]);
  if (w >= 0) await finish(db, m, w);
  return { x, p, goal };
}

export async function matchRoute(db, req) {
  const id = req.query && req.query.id;
  if (req.method === 'GET') {
    if (!id) throw new HttpError(400, 'no_id');
    const m = await load(db, id);
    const vid = await viewerId(db, req.key);
    return { status: 200, body: { match: await withFriend(db, await viewMatch(db, m, vid), m, vid) } };
  }
  if (req.method !== 'POST') throw new HttpError(405, 'method');
  const me = await authPlayer(db, req.key);
  await rateLimit(db, 'write', me.id, 60, 60);
  const body = req.body || {};

  if (!id) {
    const mode = body.mode;
    if (!MODES.includes(mode)) throw new HttpError(400, 'bad_mode');
    if (mode === 'target' && !COACHES.includes(body.coach)) throw new HttpError(400, 'bad_mode');
    const m = { id: newId(6), mode, coach: mode === 'target' ? body.coach : null, seed: mode === 'pen' ? null : randomInt(2 ** 32),
      seats: [me.id, null], names: [me.name, null], tags: [me.tag || null, null], started: [false, false], results: [null, null], kicks: [[], []], pending: null, winner: null, status: 'open', updated: 0 };
    if (body.to != null) {                                  // a challenge straight to a friend: they're already seated
      if (typeof body.to !== 'string' || !await areFriends(db, me.id, body.to)) throw new HttpError(409, 'not_friend');
      const f = await db.get(`p:${body.to}`); if (!f) throw new HttpError(409, 'not_friend');
      m.seats[1] = f.id; m.names[1] = f.name; m.tags[1] = f.tag || null; m.status = 'active';
      await db.sadd(`pm:${f.id}`, m.id);
    }
    const challenged = m.seats[1];
    if (!await db.set(`m:${m.id}`, m, { nx: true, ex: TTL })) throw new HttpError(503, 'retry');
    await save(db, m); await db.sadd(`pm:${me.id}`, m.id);
    await track(db, `match_${mode}`, me.id);
    if (challenged && await alertOk(db, me.id, challenged)) await later(notify(db, challenged, { title: 'Your turn!', body: `${me.name} challenged you to ${MODE_NAME[mode]}.`, url: `/m/${m.id}`, tag: `m:${m.id}` }));
    return { status: 201, body: { match: await withFriend(db, await viewMatch(db, m, me.id), m, me.id) } };
  }

  let alert = null;
  const res = await withLock(db, id, async () => {
    const m = await load(db, id);
    let kick;
    // tidy your list: remove a finished match (only from your list), or cancel one nobody joined (kills the link)
    if (body.action === 'hide') {
      if (m.status !== 'done' || !m.seats.includes(me.id)) throw new HttpError(409, 'not_allowed');
      await db.srem(`pm:${me.id}`, m.id); return { status: 200, body: { ok: true } };
    }
    if (body.action === 'cancel') {
      if (m.seats[0] !== me.id || m.seats[1] || m.status === 'done') throw new HttpError(409, 'not_allowed');
      await db.del(`m:${m.id}`); await db.srem(`pm:${me.id}`, m.id); return { status: 200, body: { ok: true } };
    }
    const seat = m.seats.indexOf(me.id), otherId = seat >= 0 ? m.seats[1 - seat] : null;
    const wasDone = m.status === 'done', hadResult = seat >= 0 && m.mode !== 'pen' && m.results[seat] != null;
    const wasTheirTurn = otherId ? (m.mode === 'pen' ? (await viewMatch(db, m, otherId)).yourTurn : hadResult ? 'played' : false) : false;
    if (body.action === 'join') { if (m.mode !== 'pen') await join(db, m, me.id); else if (m.seats[0] === me.id) throw new HttpError(409, 'own_match'); else if (m.seats[1] && m.seats[1] !== me.id) throw new HttpError(409, 'full'); }
    else if (body.action === 'start' && m.mode !== 'pen') { const f = await seededStart(db, m, me.id); if (f) { await save(db, m); alert = await alertOther(db, m, me, wasTheirTurn, wasDone); throw new HttpError(409, 'already_played'); } }
    else if (body.action === 'result' && m.mode !== 'pen') await seededResult(db, m, me.id, body.result);
    else if (body.action === 'shot' && m.mode === 'pen') await penShot(db, m, me.id, body);
    else if (body.action === 'dive' && m.mode === 'pen') kick = await penDive(db, m, me.id, body);
    else throw new HttpError(400, 'bad_action');
    await save(db, m); await seen(db, me.id);
    alert = await alertOther(db, m, me, wasTheirTurn, wasDone);
    const out = { match: await withFriend(db, await viewMatch(db, m, me.id), m, me.id) };
    if (kick) out.kick = kick;
    return { status: 200, body: out };
  }).catch(async e => { await sendAlert(db, alert); throw e; });   // a restart forfeit still tells the other player
  await sendAlert(db, alert);
  return res;
}

const rank = v => v.yourTurn ? 0 : v.status !== 'done' ? 1 : 2;
export async function listRoute(db, req) {
  if (req.method !== 'GET') throw new HttpError(405, 'method');
  const me = await authPlayer(db, req.key);
  const ids = await db.smembers(`pm:${me.id}`);
  const rows = [];
  for (const id of ids) {
    const m = await db.get(`m:${id}`);
    if (!m) { await db.srem(`pm:${me.id}`, id); continue; }
    rows.push({ v: await viewMatch(db, m, me.id), updated: m.updated });
  }
  rows.sort((a, b) => rank(a.v) - rank(b.v) || b.updated - a.updated);
  const { publicPlayer } = await import('./players.mjs');
  return { status: 200, body: { player: publicPlayer(me), matches: rows.slice(0, 30).map(r => r.v) } };
}
