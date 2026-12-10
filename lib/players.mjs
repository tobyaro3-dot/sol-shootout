// Players: preset nickname + number, a secret key kept on the phone, and a one-time recovery code. Nothing else.
import { createRequire } from 'node:module';
import { cleanTag } from './tagfilter.mjs';
import { seedPlayer } from './boards.mjs';
import { withLock } from './util.mjs';
import { HttpError, newId, newKey, newRecovery, sha256, rateLimit, authPlayer } from './util.mjs';
const require = createRequire(import.meta.url);
const R = require('../rules.js');

export const publicPlayer = p => ({ name: p.name, num: p.num, tag: p.tag || null, w: p.w, l: p.l, d: p.d, best: { ...p.best } });
const normCode = c => { const s = String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : null; };

async function issueKey(db, p) {
  if (p.kh) await db.del(`pk:${p.kh}`);
  const key = newKey(); p.kh = sha256(key);
  await db.set(`pk:${p.kh}`, p.id); await db.set(`p:${p.id}`, p);
  return key;
}

export async function playerRoute(db, req) {
  if (req.method === 'GET') { const p = await authPlayer(db, req.key); if (!p.seeded) await seedPlayer(db, p); return { status: 200, body: { player: publicPlayer(p) } }; }
  if (req.method !== 'POST') throw new HttpError(405, 'method');
  if (req.body && req.body.action === 'tag') return setTag(db, req);
  const { adj, noun, num } = req.body || {};
  if (!R.ADJ.includes(adj) || !R.NOUN.includes(noun)) throw new HttpError(400, 'bad_name');
  if (!Number.isInteger(num) || num < 1 || num > 99) throw new HttpError(400, 'bad_number');
  const id = newId(12), nm = `nm:${adj}|${noun}|${num}`.toLowerCase();
  if (!await db.set(nm, id, { nx: true })) throw new HttpError(409, 'taken');
  // only players actually created count; a whole team on one club wifi fits
  try { await rateLimit(db, 'create', req.ip, 30, 3600); } catch (e) { await db.del(nm); throw e; }
  let recovery; do { recovery = newRecovery(); } while (!await db.set(`rc:${recovery}`, id, { nx: true }));
  const p = { id, adj, noun, num, name: R.nickname(adj, noun, num), w: 0, l: 0, d: 0, best: { target: 0, wood: 0 }, created: Date.now(), kh: null };
  const key = await issueKey(db, p);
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
  const key = await issueKey(db, p);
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
