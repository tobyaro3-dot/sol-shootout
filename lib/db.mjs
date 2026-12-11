// Upstash Redis behind the small interface the handlers use. Credentials come from the env vars Vercel injects.
import { Redis } from '@upstash/redis';
let client;
export function realDb() {
  client ||= new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
  const r = client;
  return {
    get: k => r.get(k),
    mget: ks => ks.length ? r.mget(...ks) : Promise.resolve([]),
    /* every key matching a pattern like 'rc:*' (only for rare actions: it walks the whole keyspace) */
    scan: async match => { const out = []; let c = '0'; do { const [n, keys] = await r.scan(c, { match, count: 500 }); c = String(n); out.push(...keys); } while (c !== '0'); return out; },
    async set(k, v, o = {}) { const opt = {}; if (o.nx) opt.nx = true; if (o.ex) opt.ex = o.ex; return (await r.set(k, v, opt)) === 'OK'; },
    del: k => r.del(k),
    incr: k => r.incr(k),
    expire: (k, s) => r.expire(k, s),
    sadd: (k, x) => r.sadd(k, x),
    srem: (k, x) => r.srem(k, x),
    smembers: k => r.smembers(k),
    sismember: async (k, x) => (await r.sismember(k, x)) === 1,
    async zadd(k, score, member, o = {}) { const opt = {}; if (o.gt) opt.gt = true; if (o.lt) opt.lt = true; return (await r.zadd(k, opt, { score, member })) || 0; },
    zscore: async (k, x) => { const v = await r.zscore(k, x); return v == null ? null : Number(v); },
    zmscore: async (k, xs) => xs.length ? ((await r.zmscore(k, xs)) || xs.map(() => null)).map(v => v == null ? null : Number(v)) : [],
    zcard: k => r.zcard(k),
    zrem: (k, x) => r.zrem(k, x),
    async zrange(k, start, stop, o = {}) {
      const flat = await r.zrange(k, start, stop, { rev: !!o.rev, withScores: true }), out = [];
      for (let i = 0; i < flat.length; i += 2) out.push({ member: String(flat[i]), score: Number(flat[i + 1]) });
      return out;
    },
    zrank: async (k, x, o = {}) => { const v = o.rev ? await r.zrevrank(k, x) : await r.zrank(k, x); return v == null ? null : v; },
    hset: (k, f, v) => r.hset(k, { [f]: v }),
    hgetall: k => r.hgetall(k),
    hdel: (k, f) => r.hdel(k, f),
    async hmget(k, fs) { if (!fs.length) return []; const o = await r.hmget(k, ...fs); return fs.map(f => o && o[f] != null ? String(o[f]) : null); },
  };
}
