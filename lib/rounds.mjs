// Solo rounds that count on the boards: the server hands out the seed, then takes one result.
import { track } from './stats.mjs';
import { createRequire } from 'node:module';
import { randomInt } from 'node:crypto';
import { HttpError, newId, rateLimit, authPlayer, devFast } from './util.mjs';
import { recordBest } from './players.mjs';
import { recordScore, weekId } from './boards.mjs';
const require = createRequire(import.meta.url);
const R = require('../rules.js');
const COACHES = ['giancarlo', 'ethan', 'colin'];

export async function roundRoute(db, req) {
  if (req.method !== 'POST') throw new HttpError(405, 'method');
  const me = await authPlayer(db, req.key);
  await rateLimit(db, 'write', me.id, 60, 60);
  const id = req.query && req.query.id, body = req.body || {};
  if (!id) {
    if (!['target', 'wood'].includes(body.mode)) throw new HttpError(400, 'bad_mode');
    const rd = { id: newId(8), pid: me.id, mode: body.mode, coach: COACHES.includes(body.coach) ? body.coach : null, seed: randomInt(2 ** 32), at: Date.now() };
    await db.set(`rd:${rd.id}`, rd, { ex: 3600 });
    await track(db, `round_${rd.mode}`, rd.pid);
    return { status: 201, body: { round: { id: rd.id, mode: rd.mode, seed: rd.seed } } };
  }
  const rd = typeof id === 'string' && /^[A-Z0-9]{4,12}$/.test(id) ? await db.get(`rd:${id}`) : null;
  if (rd && rd.pid !== me.id) throw new HttpError(404, 'gone');
  if (!rd) {
    if (await db.get(`rdone:${id}`) === me.id) return { status: 200, body: { saved: false } }; // a retry of a saved round
    throw new HttpError(404, 'gone');
  }
  const r = body.result, ok = rd.mode === 'target' ? R.validTarget(r) : R.validWood(r);
  if (!ok) throw new HttpError(400, 'bad_result');
  if (!devFast() && Date.now() - (rd.at || 0) < R.minRoundMs(rd.mode, r)) throw new HttpError(400, 'too_fast');
  if (!await db.set(`rdone:${id}`, me.id, { nx: true, ex: 3600 })) return { status: 200, body: { saved: false } }; // first result wins
  const clean = rd.mode === 'target' ? { hits: r.hits, shots: r.shots, score: r.score } : { finished: r.finished, prog: r.prog, shots: r.shots };
  await recordBest(db, me.id, rd.mode, clean, me);
  const now = Date.now();
  await recordScore(db, me.id, rd.mode, clean, now);
  const b = rd.mode, key = `lb:${b}:${weekId(now)}`, rank = await db.zrank(key, me.id, { rev: b === 'target' });
  const week = rank == null ? null : { rank: rank + 1 };
  return { status: 200, body: { saved: true, week } };
}
