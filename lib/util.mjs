import { randomBytes, randomInt, createHash } from 'node:crypto';

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
export const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0, 1
export const newId = (len, alphabet = ALPHA) => Array.from({ length: len }, () => alphabet[randomInt(alphabet.length)]).join('');
export const newKey = () => randomBytes(32).toString('base64url');
export const newRecovery = () => `${newId(3)}-${newId(3)}`;
export const sha256 = s => createHash('sha256').update(String(s)).digest('hex');

export async function rateLimit(db, scope, who, max, windowSec) {
  const k = `rl:${scope}:${who}:${Math.floor(Date.now() / 1000 / windowSec)}`;
  const n = await db.incr(k);
  if (n === 1) await db.expire(k, windowSec);
  if (n > max) throw new HttpError(429, 'slow_down');
}

export async function withLock(db, id, fn) {
  const lk = `lk:m:${id}`;
  if (!await db.set(lk, 1, { nx: true, ex: 5 })) throw new HttpError(409, 'busy');
  try { return await fn(); } finally { await db.del(lk); }
}
/* work that shouldn't hold up the reply (like alerts): on Vercel it finishes after the response; elsewhere it's awaited */
export async function later(p) {
  if (process.env.VERCEL) { try { const { waitUntil } = await import('@vercel/functions'); waitUntil(p); return; } catch (e) { /* fall through */ } }
  await p;
}
/* local dev/test server only: lets scripted rounds finish instantly */
export const devFast = () => process.env.SOL_DEV_FAST === '1';

export async function authPlayer(db, key) {
  if (!key || typeof key !== 'string') throw new HttpError(401, 'no_player');
  const h = sha256(key), id = await db.get(`pk:${h}`);
  const p = id && await db.get(`p:${id}`);
  if (!p) throw new HttpError(401, 'no_player');
  // a key works only while it's on the player's device list (pkeys:<id>), so signing out always sticks
  if (await db.zscore(`pkeys:${id}`, h) == null) {
    // players from before multi-device had one key hash in p.kh: move it onto the list the first time
    if (p.kh === h && !(await db.zcard(`pkeys:${id}`))) await db.zadd(`pkeys:${id}`, p.created || 0, h);
    else throw new HttpError(401, 'no_player');
  }
  return p;
}
