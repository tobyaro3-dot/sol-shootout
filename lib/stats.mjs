// Game stats for the owner: totals only (counts per day), never names or anything personal.
// st:e:<event>:<day> and st:e:<event>:all are counters; st:u:<day> is the set of player ids active that day.
import { HttpError, rateLimit, authPlayer } from './util.mjs';

const KEEP = 120 * 86400;   // daily keys last about four months
export const EVENTS = ['player_new', 'round_target', 'round_wood', 'match_pen', 'match_wood', 'match_target', 'match_done',
  'local_cpu', 'local_pvp', 'local_target', 'local_wood', 'local_wood2'];
const LOCAL = new Set(EVENTS.filter(e => e.startsWith('local_')));   // games played on one phone, reported by the page

/* the day in Orlando time, like 2026-12-11 */
export function dayId(ms = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}
const lastDays = (n, ms = Date.now()) => Array.from({ length: n }, (_, i) => dayId(ms - (n - 1 - i) * 86400000));

/* count one event (and the player as active today); a stats failure never breaks the game */
/* players who asked not to be counted (the game's owner testing): their plays never reach the totals */
const SKIP = 'st:skip';
export async function track(db, event, pid) {
  try {
    if (pid && await db.sismember(SKIP, pid)) return;
    const d = dayId(), k = `st:e:${event}:${d}`;
    if (await db.incr(k) === 1) await db.expire(k, KEEP);
    await db.incr(`st:e:${event}:all`);
    if (pid) { const u = `st:u:${d}`; await db.sadd(u, pid); await db.expire(u, KEEP); }
  } catch (e) { /* stats are a bonus */ }
}

/* a player was active today (they made a move) */
export async function seen(db, pid) {
  try { if (await db.sismember(SKIP, pid)) return; const u = `st:u:${dayId()}`; if (await db.sadd(u, pid)) await db.expire(u, KEEP); } catch (e) { /* stats are a bonus */ }
}

/* players made before stats existed: counted once by walking the player records */
async function backfill(db) {
  if (await db.get('st:base')) return;
  const n = (await db.scan('p:*')).length;
  const counted = Number(await db.get('st:e:player_new:all')) || 0;
  if (n > counted) await db.set('st:e:player_new:all', n);
  await db.set('st:base', 1);
}

export async function statsRoute(db, req) {
  if (req.method === 'POST') {
    const e = req.body && req.body.e;
    if (e === 'exclude_me' || e === 'include_me') {          // the stats page's "don't count my plays" switch
      let id = null;
      if (req.key) try { id = (await authPlayer(db, req.key)).id; } catch (err) { if (err.status !== 401) throw err; }
      if (id) { if (e === 'exclude_me') { await db.sadd(SKIP, id); await db.srem(`st:u:${dayId()}`, id); } else await db.srem(SKIP, id); }   // also off today's 'played'
      return { status: 200, body: { ok: true, excluded: !!id && e === 'exclude_me' } };
    }
    if (!LOCAL.has(e)) throw new HttpError(400, 'bad_event');
    await rateLimit(db, 'stat', req.ip || 'ip', 60, 3600);
    // a phone with a player counts that player as played today; a bad or signed-out key still counts the game
    let pid = null;
    if (req.key) try { pid = (await authPlayer(db, req.key)).id; } catch (err) { if (err.status !== 401) throw err; }
    await track(db, e, pid);
    return { status: 200, body: { ok: true } };
  }
  if (req.method !== 'GET') throw new HttpError(405, 'method');
  await backfill(db);
  const days = lastDays(7), today = days[6];
  const vals = await db.mget(EVENTS.flatMap(e => days.map(d => `st:e:${e}:${d}`)));
  const week = {}, perDay = days.map(d => ({ day: d, games: 0 }));
  EVENTS.forEach((e, i) => {
    week[e] = 0;
    days.forEach((_, j) => { const v = Number(vals[i * 7 + j]) || 0; week[e] += v; if (e !== 'player_new' && e !== 'match_done') perDay[j].games += v; });
  });
  const sets = await Promise.all(days.map(d => db.smembers(`st:u:${d}`)));
  const weekUsers = new Set(sets.flat());
  return { status: 200, body: {
    players: { total: Number(await db.get('st:e:player_new:all')) || 0, week: week.player_new },
    active: { today: sets[6].length, week: weekUsers.size },
    games: { week },
    days: perDay,
    asOf: today,
  } };
}
