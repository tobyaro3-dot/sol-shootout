// Upstash Redis behind the small interface the handlers use. Credentials come from the env vars Vercel injects.
import { Redis } from '@upstash/redis';
let client;
export function realDb() {
  client ||= new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
  const r = client;
  return {
    get: k => r.get(k),
    async set(k, v, o = {}) { const opt = {}; if (o.nx) opt.nx = true; if (o.ex) opt.ex = o.ex; return (await r.set(k, v, opt)) === 'OK'; },
    del: k => r.del(k),
    incr: k => r.incr(k),
    expire: (k, s) => r.expire(k, s),
    sadd: (k, x) => r.sadd(k, x),
    srem: (k, x) => r.srem(k, x),
    smembers: k => r.smembers(k),
  };
}
