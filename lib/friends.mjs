// Friends: added only through your friend link or by choosing to after a finished match. No search, no requests.
import { HttpError, newId, rateLimit, authPlayer, withLock } from './util.mjs';

const view = p => ({ id: p.id, name: p.name, tag: p.tag || null });
async function linkCode(db, p) {
  if (p.fc && await db.get(`fc:${p.fc}`) === p.id) return p.fc;
  let c; do { c = newId(8); } while (!await db.set(`fc:${c}`, p.id, { nx: true }));
  p.fc = c; await db.set(`p:${p.id}`, p); return c;
}
async function befriend(db, a, b) {
  await db.sadd(`fr:${a}`, b); await db.sadd(`fr:${b}`, a);
  await db.del(`fbk:${a}:${b}`); await db.del(`fbk:${b}:${a}`);   // being friends again clears any old block
}
export const areFriends = (db, a, b) => db.sismember(`fr:${a}`, b);

export async function friendsRoute(db, req) {
  const me = await authPlayer(db, req.key);
  if (req.method === 'GET') {
    const ids = await db.smembers(`fr:${me.id}`), friends = [];
    for (const id of ids) { const p = await db.get(`p:${id}`); if (p) friends.push(view(p)); }
    friends.sort((x, y) => x.name.localeCompare(y.name));
    return { status: 200, body: { link: `/f/${await linkCode(db, me)}`, friends } };
  }
  if (req.method !== 'POST') throw new HttpError(405, 'method');
  await rateLimit(db, 'write', me.id, 60, 60);
  const b = req.body || {};
  if (b.action === 'link') {
    const owner = typeof b.code === 'string' && /^[A-Z0-9]{6,10}$/.test(b.code.toUpperCase()) ? await db.get(`fc:${b.code.toUpperCase()}`) : null;
    if (owner === me.id) throw new HttpError(409, 'own_link');
    const p = owner && await db.get(`p:${owner}`);
    // a removed friend is blocked from the link the owner had when they removed them, not from a new one
    if (!p || await db.get(`fbk:${owner}:${me.id}`) === b.code.toUpperCase()) throw new HttpError(409, 'link_dead');
    await befriend(db, me.id, owner);
    return { status: 200, body: { friend: view(p) } };
  }
  if (b.action === 'match') {
    // both players have to tap Add, so a stranger who joined a forwarded link can't add a kid on their own
    if (typeof b.matchId !== 'string') throw new HttpError(409, 'not_finished');
    return withLock(db, b.matchId, async () => {
      const m = await db.get(`m:${b.matchId}`);
      if (!m || m.status !== 'done' || !m.seats.includes(me.id) || !m.seats[0] || !m.seats[1]) throw new HttpError(409, 'not_finished');
      const seat = m.seats.indexOf(me.id), other = m.seats[1 - seat];
      if (await db.get(`fbk:${other}:${me.id}`) != null) throw new HttpError(409, 'blocked');
      m.addReq = m.addReq || [false, false]; m.addReq[seat] = true;
      await db.set(`m:${m.id}`, m, { ex: 604800 });
      if (!m.addReq[1 - seat]) return { status: 200, body: { pending: true } };
      await befriend(db, me.id, other);
      return { status: 200, body: { friend: view(await db.get(`p:${other}`)) } };
    });
  }
  if (b.action === 'remove') {
    if (typeof b.id !== 'string') throw new HttpError(400, 'bad_id');
    await db.srem(`fr:${me.id}`, b.id); await db.srem(`fr:${b.id}`, me.id);
    await db.set(`fbk:${me.id}:${b.id}`, me.fc || '-');   // blocks the link you have right now
    return { status: 200, body: {} };
  }
  if (b.action === 'newlink') {
    if (me.fc) await db.del(`fc:${me.fc}`);
    me.fc = null; return { status: 200, body: { link: `/f/${await linkCode(db, me)}` } };
  }
  throw new HttpError(400, 'bad_action');
}
