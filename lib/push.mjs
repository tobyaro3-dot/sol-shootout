// "Your turn" alerts (Web Push). A player's devices are kept in ps:<playerId> (endpoint -> {sub, at}), at most 5.
// Needs VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY set in the Vercel project; without them alerts are simply off.
import { HttpError, authPlayer, rateLimit, sha256 } from './util.mjs';

const MAX_DEVICES = 5;
const keys = () => process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY ? { pub: process.env.VAPID_PUBLIC_KEY, priv: process.env.VAPID_PRIVATE_KEY } : null;

let send = async (sub, payload) => {
  const k = keys(), webpush = (await import('web-push')).default;   // loaded only when an alert goes out
  await webpush.sendNotification(sub, payload, {
    TTL: 86400, timeout: 3000,
    vapidDetails: { subject: process.env.VAPID_SUBJECT || 'https://sol-shootout.vercel.app', publicKey: k.pub, privateKey: k.priv },
  });
};
/* tests swap in a fake push service */
export function setSender(fn) { send = fn; }

/* only the real browser push services, so nobody can make the server call some other address */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
const okHost = ep => { try { const u = new URL(ep); return u.protocol === 'https:' && !u.port && PUSH_HOSTS.some(r => r.test(u.hostname)); } catch (e) { return false; } };
const bytes = s => typeof s === 'string' && /^[A-Za-z0-9_-]+=*$/.test(s) ? Buffer.from(s, 'base64url').length : 0;
const okSub = s => s && typeof s.endpoint === 'string' && s.endpoint.length <= 600 && okHost(s.endpoint)
  && s.keys && bytes(s.keys.p256dh) === 65 && bytes(s.keys.auth) === 16;

export async function pushRoute(db, req) {
  if (req.method === 'GET') return { status: 200, body: { key: keys() ? keys().pub : null } };
  if (req.method !== 'POST') throw new HttpError(405, 'method');
  const me = await authPlayer(db, req.key);
  await rateLimit(db, 'write', me.id, 60, 60);
  const body = req.body || {};
  if (body.action === 'off') {
    if (typeof body.endpoint === 'string') { await db.hdel(`ps:${me.id}`, body.endpoint); await db.del(`pse:${sha256(body.endpoint)}`); }
    return { status: 200, body: { ok: true } };
  }
  if (!keys()) throw new HttpError(503, 'alerts_off');
  const sub = body.sub;
  if (!okSub(sub)) throw new HttpError(400, 'bad_sub');
  const k = `ps:${me.id}`, ek = `pse:${sha256(sub.endpoint)}`;
  // a device alerts one player: if it was on someone else's list (a shared tablet), take it off theirs
  const prev = await db.get(ek); if (prev && String(prev) !== me.id) await db.hdel(`ps:${prev}`, sub.endpoint);
  await db.set(ek, me.id);
  // kh ties the alert to this device's sign-in, so signing the device out stops its alerts
  await db.hset(k, sub.endpoint, { sub: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, at: Date.now(), kh: sha256(req.key) });
  const all = Object.entries(await db.hgetall(k) || {}).sort((a, b) => a[1].at - b[1].at);
  for (const [ep] of all.slice(0, Math.max(0, all.length - MAX_DEVICES))) await db.hdel(k, ep);
  return { status: 200, body: { ok: true } };
}

/* send an alert to every device of a player; never throws */
export async function notify(db, pid, msg) {
  try {
    if (!keys() || !pid) return;
    const subs = await db.hgetall(`ps:${pid}`); if (!subs) return;
    const payload = JSON.stringify(msg), live = new Set((await db.zrange(`pkeys:${pid}`, 0, -1)).map(e => e.member));
    await Promise.all(Object.entries(subs).map(async ([ep, v]) => {
      if (v.kh && !live.has(v.kh)) return db.hdel(`ps:${pid}`, ep);   // that device was signed out
      try { await send(v.sub, payload); }
      catch (e) { if (e && [400, 403, 404, 410].includes(e.statusCode)) await db.hdel(`ps:${pid}`, ep); }   // unsubscribed or no longer valid
    }));
  } catch (e) { /* alerts are a bonus: a failure here must never break a move */ }
}
