// Leaderboards: Target (most hits), Woodwork (fewest shots to finish), Penalties (most Head 2 Head penalty-match wins).
// Each board is a Redis sorted set per week (Monday 00:00 New York) and one for all time.
// A score is stored as one number: value * 1e10 -/+ seconds, so ties go to whoever got there first.
import { HttpError, authPlayer } from './util.mjs';

const E = 1e10, WEEK_TTL = 21 * 86400, BOARDS = ['target', 'wood', 'pen'];   // 'pen' replaced 'h2h' (all match wins) on 2026-12-10, starting fresh
const higherIsBetter = b => b !== 'wood';
const enc = (b, value, ms) => { const t = Math.floor(ms / 1000); return higherIsBetter(b) ? value * E - t : value * E + t; };
const dec = (b, score) => higherIsBetter(b) ? Math.ceil(score / E) : Math.floor(score / E);

const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' });
/* "2026-12-07": the New York date of the Monday that starts the week containing ms */
export function weekId(ms) {
  const parts = Object.fromEntries(NY.formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  const back = (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday));
  const d = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day - back));
  return d.toISOString().slice(0, 10);
}
const keys = (b, ms) => [`lb:${b}:${weekId(ms)}`, `lb:${b}:all`];

async function put(db, b, pid, value, ms) {
  const [wk, all] = keys(b, ms), score = enc(b, value, ms), opt = higherIsBetter(b) ? { gt: true } : { lt: true };
  if (await db.zadd(wk, score, pid, opt)) await db.expire(wk, WEEK_TTL);   // only a new player needs the expiry set
  await db.zadd(all, score, pid, opt);
}

/* a saved round: Target counts hits; Woodwork counts shots, finished rounds only */
export async function recordScore(db, pid, mode, result, ms = Date.now()) {
  if (mode === 'target' && Number.isInteger(result.hits) && result.hits > 0) return put(db, 'target', pid, result.hits, ms);
  if (mode === 'wood' && result.finished === true && Number.isInteger(result.shots)) return put(db, 'wood', pid, result.shots, ms);
}

/* a penalties-match win, unless it's yourself, a brand-new player, or a 4th+ win over the same player this week */
export async function recordWin(db, winnerId, loserId, ms = Date.now()) {
  if (!winnerId || !loserId || winnerId === loserId) return;
  const loser = await db.get(`p:${loserId}`);
  if (!loser || ms - (loser.created || 0) < 3600 * 1000) return;
  const pair = `wv:${weekId(ms)}:${winnerId}:${loserId}`, n = await db.incr(pair);
  if (n === 1) await db.expire(pair, WEEK_TTL);
  if (n > 3) return;
  for (const k of keys('pen', ms)) {
    const cur = await db.zscore(k, winnerId), wins = cur == null ? 0 : dec('pen', cur);
    await db.zadd(k, enc('pen', wins + 1, ms), winnerId);
    if (k.endsWith(weekId(ms))) await db.expire(k, WEEK_TTL);
  }
}

/* once per player: existing bests go onto the all-time boards; name and tag go into the lookup hashes */
export async function seedPlayer(db, p, ms = Date.now()) {
  await db.hset('pn', p.id, p.name); await db.hset('pt', p.id, p.tag || '');
  if (p.seeded) return;
  if (p.best && p.best.target > 0) await db.zadd('lb:target:all', enc('target', p.best.target, ms), p.id, { gt: true });
  if (p.best && p.best.wood > 0) await db.zadd('lb:wood:all', enc('wood', p.best.wood, ms), p.id, { lt: true });
  p.seeded = true; await db.set(`p:${p.id}`, p);
}

async function names(db, ids) {
  const [ns, ts, as] = [await db.hmget('pn', ids), await db.hmget('pt', ids), await db.hmget('pa', ids)];
  for (let i = 0; i < ids.length; i++) if (ns[i] == null) { const p = await db.get(`p:${ids[i]}`); if (p) { ns[i] = p.name; await db.hset('pn', p.id, p.name); } }
  return ids.map((_, i) => ({ name: ns[i] || 'Player', tag: ts[i] || null, av: as[i] === '' || as[i] == null ? null : +as[i] }));
}

export async function boardRoute(db, req) {
  if (req.method !== 'GET') throw new HttpError(405, 'method');
  const me = await authPlayer(db, req.key);
  const { b, p, v } = req.query || {};
  if (!BOARDS.includes(b) || !['week', 'all'].includes(p) || !['everyone', 'friends'].includes(v)) throw new HttpError(400, 'bad_board');
  if (!me.seeded) await seedPlayer(db, me);
  const key = p === 'all' ? `lb:${b}:all` : `lb:${b}:${weekId(Date.now())}`, rev = higherIsBetter(b);
  const friends = new Set(await db.smembers(`fr:${me.id}`));
  const row = (id, score, rank, nm) => {
    const r = { rank, name: nm.name, value: dec(b, score) };
    if ((friends.has(id) || id === me.id) && nm.tag) r.tag = nm.tag;
    if (nm.av != null) r.av = nm.av;   // avatars come from a fixed set, so everyone can see them
    if (id === me.id) r.me = true;
    return r;
  };
  let entries, myRank = null, myScore = null, above = null;
  if (v === 'friends') {
    const ids = [me.id, ...friends], scores = await db.zmscore(key, ids);
    entries = ids.map((id, i) => ({ member: id, score: scores[i] })).filter(e => e.score != null)
      .sort((x, y) => rev ? y.score - x.score : x.score - y.score);
    const i = entries.findIndex(e => e.member === me.id);
    if (i >= 0) { myRank = i + 1; myScore = entries[i].score; if (i > 0) above = { ...entries[i - 1], rank: i }; }
  } else {
    entries = await db.zrange(key, 0, 19, { rev });
    const r = await db.zrank(key, me.id, { rev });
    if (r != null) {
      myRank = r + 1; myScore = await db.zscore(key, me.id);
      if (r > 0) { const [a] = await db.zrange(key, r - 1, r - 1, { rev }); if (a) above = { ...a, rank: r }; }
    }
  }
  // 0-hit Target rounds (some were saved before they were refused) never show
  const blank = s => b === 'target' && dec(b, s) <= 0;
  entries = entries.filter(e => !blank(e.score));
  if (myScore != null && blank(myScore)) { myRank = null; above = null; }
  const nms = await names(db, entries.map(e => e.member));
  const rows = entries.map((e, i) => row(e.member, e.score, i + 1, nms[i]));
  let aboveRow = null, mine = null;
  if (above && above.rank > rows.length) { const [nm] = await names(db, [above.member]); aboveRow = row(above.member, above.score, above.rank, nm); delete aboveRow.me; }   // not when it's already listed
  if (myRank) { const [nm] = await names(db, [me.id]); mine = { rank: myRank, value: dec(b, myScore), name: nm.name }; if (nm.tag) mine.tag = nm.tag; if (nm.av != null) mine.av = nm.av; }
  return { status: 200, body: { rows, me: mine, above: aboveRow } };
}

/* your place on each board this week (1 = top), or null if you're not on it */
export async function weekRanks(db, pid, ms = Date.now()) {
  const out = {};
  for (const b of BOARDS) { const r = await db.zrank(`lb:${b}:${weekId(ms)}`, pid, { rev: higherIsBetter(b) }); out[b] = r == null ? null : r + 1; }
  return out;
}
