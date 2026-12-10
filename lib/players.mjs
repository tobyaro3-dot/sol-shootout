// Players: preset nickname + number, a secret key on each device (up to 3), and a player code to sign in on another device. Nothing else.
import { createRequire } from 'node:module';
import { cleanTag } from './tagfilter.mjs';
import { seedPlayer, weekRanks } from './boards.mjs';
import { withLock } from './util.mjs';
import { HttpError, newId, newKey, newRecovery, sha256, rateLimit, authPlayer } from './util.mjs';
const require = createRequire(import.meta.url);
const R = require('../rules.js');

export const publicPlayer = p => ({ name: p.name, num: p.num, tag: p.tag || null, w: p.w, l: p.l, d: p.d, best: { ...p.best } });
const normCode = c => { const s = String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : null; };

const MAX_DEVICES = 3;
/* players made before multi-device kept one key hash in p.kh */
const keysOf = p => p.keys || (p.kh ? [{ h: p.kh, at: p.created || 0 }] : []);

/* signs in one more device; past 3, the oldest is signed out */
async function addKey(db, p) {
  const key = newKey(), keys = [...keysOf(p), { h: sha256(key), at: Date.now() }];
  while (keys.length > MAX_DEVICES) await db.del(`pk:${keys.shift().h}`);
  p.keys = keys; delete p.kh;
  await db.set(`pk:${sha256(key)}`, p.id); await db.set(`p:${p.id}`, p);
  return key;
}
async function newCode(db, id) {
  let code; do { code = newRecovery(); } while (!await db.set(`rc:${code}`, id, { nx: true }));
  return code;
}
/* keep only the devices whose key hashes pass the test */
async function keepKeys(db, p, keep) {
  const keys = keysOf(p);
  for (const k of keys) if (!keep(k)) await db.del(`pk:${k.h}`);
  p.keys = keys.filter(keep); delete p.kh; await db.set(`p:${p.id}`, p);
  return p.keys.length;
}

async function profile(db, p) {
  if (!p.rc) { p.rc = await newCode(db, p.id); await db.set(`p:${p.id}`, p); }   // made before codes were kept: a fresh one, the old one still works
  return { player: publicPlayer(p), devices: keysOf(p).length, code: p.rc, week: await weekRanks(db, p.id) };
}

export async function playerRoute(db, req) {
  if (req.method === 'GET') {
    const p = await authPlayer(db, req.key); if (!p.seeded) await seedPlayer(db, p);
    if (req.query && req.query.profile) return { status: 200, body: await profile(db, p) };
    return { status: 200, body: { player: publicPlayer(p) } };
  }
  if (req.method !== 'POST') throw new HttpError(405, 'method');
  const action = req.body && req.body.action;
  if (action === 'tag') return setTag(db, req);
  if (action === 'signout_others' || action === 'signout') {
    const p = await authPlayer(db, req.key), mine = sha256(req.key);
    await rateLimit(db, 'write', p.id, 60, 60);
    const devices = await keepKeys(db, p, k => (k.h === mine) === (action === 'signout_others'));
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
  const p = { id, adj, noun, num, name: R.nickname(adj, noun, num), w: 0, l: 0, d: 0, best: { target: 0, wood: 0 }, created: Date.now(), keys: [], rc: recovery };
  const key = await addKey(db, p);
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
  const key = await addKey(db, p);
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
