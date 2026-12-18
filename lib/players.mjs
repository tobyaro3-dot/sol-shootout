// Players: preset nickname + number, a secret key on each device (up to 3), and a player code to sign in on another device. Nothing else.
import { createRequire } from 'node:module';
import { cleanTag } from './tagfilter.mjs';
import { seedPlayer, weekRanks } from './boards.mjs';
import { track } from './stats.mjs';
import { withLock } from './util.mjs';
import { HttpError, newId, newKey, newRecovery, sha256, rateLimit, authPlayer } from './util.mjs';
const require = createRequire(import.meta.url);
const R = require('../rules.js');
const Balls = require('../balls.js');

export const AVATARS = 8;   // avatar ids 0-7 (pictures live in avatars.js); null = Sol crest
export const publicPlayer = p => ({ name: p.name, num: p.num, tag: p.tag || null, av: Number.isInteger(p.av) ? p.av : null, w: p.w, l: p.l, d: p.d, best: { ...p.best } });
const normCode = c => { const s = String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : null; };

const MAX_DEVICES = 3;
/* signed-in devices: a sorted set of key hashes by sign-in time, kept apart from the player record so a
   stale copy of the player can never drop one. Past 3, the oldest is signed out. */
const devs = id => `pkeys:${id}`;
async function addKey(db, id) {
  const key = newKey(), h = sha256(key);
  const [last] = await db.zrange(devs(id), -1, -1);   // always after the newest, so "oldest" is never a tie
  await db.zadd(devs(id), Math.max(Date.now(), last ? last.score + 1 : 0), h); await db.set(`pk:${h}`, id);
  for (let n = await db.zcard(devs(id)); n > MAX_DEVICES; n--) {
    const [old] = await db.zrange(devs(id), 0, 0); if (!old) break;
    await db.zrem(devs(id), old.member); await db.del(`pk:${old.member}`);
  }
  return key;
}
/* every code a player is given is also kept in prcs:<id>, so a new code can retire the old ones cheaply */
async function newCode(db, id) {
  let code; do { code = newRecovery(); } while (!await db.set(`rc:${code}`, id, { nx: true }));
  await db.sadd(`prcs:${id}`, code);
  return code;
}
/* keep only the devices whose key hashes pass the test */
async function keepKeys(db, id, keep) {
  for (const { member } of await db.zrange(devs(id), 0, -1)) if (!keep(member)) { await db.zrem(devs(id), member); await db.del(`pk:${member}`); }
  return db.zcard(devs(id));
}
/* the player code lives at prc:<id>. Players from before it was kept get a fresh one (their old one still works). */
async function codeOf(db, id) {
  const have = await db.get(`prc:${id}`); if (have) return have;
  const c = await newCode(db, id);
  if (await db.set(`prc:${id}`, c, { nx: true })) return c;
  await db.del(`rc:${c}`); return db.get(`prc:${id}`);   // another request got there first: use its code
}

async function profile(db, p) {
  return { player: publicPlayer(p), devices: await db.zcard(devs(p.id)), code: await codeOf(db, p.id), week: await weekRanks(db, p.id) };
}

/* Ball Locker: progress (goals, best run, modes, coach ball) and the equipped ball, kept per player at bl:<id>.
   Copies from each device are merged (most of each), and the coach ball unlocks for a top 3 place on any weekly board. */
export async function ballOf(db, id) { const v = id && await db.get(`bl:${id}`); return v ? Balls.cleanBall(v.eq) : { id: 'classic' }; }
async function locker(db, p, incoming) {
  const k = `bl:${p.id}`, old = await db.get(k) || {};
  const prog = Balls.merge(old.p, incoming && incoming.p);
  if (!prog.coach) { const w = await weekRanks(db, p.id); if (Object.values(w).some(r => r != null && r <= 3)) prog.coach = true; }
  if (await db.sismember('st:skip', p.id)) Object.assign(prog, { goals: Math.max(prog.goals, 50), best: Math.max(prog.best, 5), modes: Balls.MODES.slice(), coach: true });   // the owner's own test player (stats page "not counted") has every ball
  let eq = Balls.cleanBall(incoming && incoming.eq ? incoming.eq : old.eq);
  if (!Balls.unlocked(eq.id, prog)) eq = Balls.cleanBall(old.eq && Balls.unlocked(Balls.cleanBall(old.eq).id, prog) ? old.eq : null);
  const next = { p: { ...prog, cur: 0 }, eq };   // the current run lives on the device
  if (JSON.stringify(next) !== JSON.stringify(old)) await db.set(k, next);
  return { p: prog, eq };
}

export async function playerRoute(db, req) {
  if (req.method === 'GET') {
    const p = await authPlayer(db, req.key); if (!p.seeded) await seedPlayer(db, p);
    if (req.query && req.query.profile) return { status: 200, body: await profile(db, p) };
    if (req.query && req.query.locker) return { status: 200, body: { locker: await locker(db, p, null) } };
    return { status: 200, body: { player: publicPlayer(p) } };
  }
  if (req.method !== 'POST') throw new HttpError(405, 'method');
  const action = req.body && req.body.action;
  if (action === 'tag') return setTag(db, req);
  if (action === 'locker') {
    const p = await authPlayer(db, req.key);
    await rateLimit(db, 'write', p.id, 60, 60);
    return { status: 200, body: { locker: await locker(db, p, req.body) } };
  }
  if (action === 'avatar') {
    const av = req.body.av;
    if (av !== null && !(Number.isInteger(av) && av >= 0 && av < AVATARS)) throw new HttpError(400, 'bad_avatar');
    const p = await authPlayer(db, req.key);
    await rateLimit(db, 'write', p.id, 60, 60);
    const fresh = await db.get(`p:${p.id}`) || p; fresh.av = av; await db.set(`p:${p.id}`, fresh);
    await db.hset('pa', p.id, av === null ? '' : String(av));
    return { status: 200, body: { player: publicPlayer(fresh) } };
  }
  if (action === 'newcode') {
    // a fresh player code; every old one stops working (including codes from before codes were kept)
    const p = await authPlayer(db, req.key);
    await rateLimit(db, 'newcode', p.id, 5, 3600);
    const lk = `lk:p:${p.id}`, mine = newKey();
    if (!await db.set(lk, mine, { nx: true, ex: 10 })) throw new HttpError(409, 'busy');   // one rotation at a time per player
    try {
      const code = await newCode(db, p.id);
      await db.set(`prc:${p.id}`, code);
      for (const old of await db.smembers(`prcs:${p.id}`)) if (old !== code) { await db.del(`rc:${old}`); await db.srem(`prcs:${p.id}`, old); }
      if (!await db.get(`pcl:${p.id}`)) {
        // players from before codes were tracked: find their untracked codes once (walks the keyspace, so only the first time)
        const ks = (await db.scan('rc:*')).filter(k => k !== `rc:${code}`);
        for (let i = 0; i < ks.length; i += 100) {
          const part = ks.slice(i, i + 100), vs = await db.mget(part);
          for (let j = 0; j < part.length; j++) if (vs[j] != null && String(vs[j]) === p.id) await db.del(part[j]);
        }
        await db.set(`pcl:${p.id}`, 1);
      }
      return { status: 200, body: { code } };
    } finally { if (await db.get(lk) === mine) await db.del(lk); }
  }
  if (action === 'signout_others' || action === 'signout') {
    const p = await authPlayer(db, req.key), mine = sha256(req.key);
    await rateLimit(db, 'write', p.id, 60, 60);
    const devices = await keepKeys(db, p.id, h => (h === mine) === (action === 'signout_others'));
    return { status: 200, body: { devices } };
  }
  const { adj, noun, num } = req.body || {};
  if (!R.ADJ.includes(adj) || !R.NOUN.includes(noun)) throw new HttpError(400, 'bad_name');
  if (!Number.isInteger(num) || num < 1 || num > 99) throw new HttpError(400, 'bad_number');
  const id = newId(12), nm = `nm:${adj}|${noun}|${num}`.toLowerCase();
  if (!await db.set(nm, id, { nx: true })) throw new HttpError(409, 'taken');
  // only players actually created count; a whole team on one club wifi fits
  try { await rateLimit(db, 'create', req.ip, 30, 3600); } catch (e) { await db.del(nm); throw e; }
  const recovery = await newCode(db, id);
  await db.set(`pcl:${id}`, 1);   // made after codes were tracked: no untracked old codes to hunt for
  await track(db, 'player_new', id);
  const p = { id, adj, noun, num, name: R.nickname(adj, noun, num), w: 0, l: 0, d: 0, best: { target: 0, wood: 0 }, created: Date.now() };
  await db.set(`p:${id}`, p); await db.set(`prc:${id}`, recovery);
  const key = await addKey(db, id);
  await seedPlayer(db, p);
  return { status: 201, body: { player: publicPlayer(p), key, recovery } };
}

export async function recoverRoute(db, req) {
  if (req.method !== 'POST') throw new HttpError(405, 'method');
  await rateLimit(db, 'recover', req.ip, 10, 3600);
  const code = normCode(req.body && req.body.code);
  const id = code && await db.get(`rc:${code}`);
  const p = id && await db.get(`p:${id}`);
  if (!p) throw new HttpError(404, 'not_found');
  const key = await addKey(db, p.id);
  return { status: 200, body: { player: publicPlayer(p), key } };
}

export async function recordResult(db, id, field) {
  const p = await db.get(`p:${id}`); if (!p) return;
  p[field]++; await db.set(`p:${id}`, p);
}
export async function recordBest(db, id, mode, r, known) {
  const p = known || await db.get(`p:${id}`); if (!p) return;
  if (mode === 'target' && r.hits > p.best.target) p.best.target = r.hits;
  if (mode === 'wood' && r.finished && (!p.best.wood || r.shots < p.best.wood)) p.best.wood = r.shots;
  await db.set(`p:${id}`, p);
}

/* name tag: "Marcus L.", or null to remove; copied onto the matches you're in so opponents see it */
async function setTag(db, req) {
  const me = await authPlayer(db, req.key);
  await rateLimit(db, 'write', me.id, 60, 60);
  const { first, initial } = req.body;
  let tag = null;
  if (first != null || initial != null) { tag = cleanTag(first, initial); if (!tag) throw new HttpError(400, 'bad_tag'); }
  me.tag = tag; await db.set(`p:${me.id}`, me); await db.hset('pt', me.id, tag || '');
  for (const id of await db.smembers(`pm:${me.id}`)) {
    // under the match lock so a move saved at the same moment isn't overwritten
    try {
      await withLock(db, id, async () => {
        const m = await db.get(`m:${id}`); if (!m) return;
        const seat = m.seats.indexOf(me.id); if (seat < 0) return;
        m.tags = m.tags || [null, null]; m.tags[seat] = tag;
        await db.set(`m:${id}`, m, { ex: 604800 });
      });
    } catch (e) { if (e.code !== 'busy') throw e; }   // a match mid-move keeps the old tag until the next change
  }
  return { status: 200, body: { player: publicPlayer(me) } };
}
