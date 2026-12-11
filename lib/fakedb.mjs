// In-memory stand-in for Redis with the same small interface as realDb(). Used by tests and scripts/dev.mjs.
export function fakeDb({ now = () => Date.now() } = {}) {
  const m = new Map(); // key -> {v, exp}
  const live = k => { const e = m.get(k); if (!e) return null; if (e.exp && now() >= e.exp) { m.delete(k); return null; } return e; };
  const copy = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
  return {
    async get(k) { const e = live(k); return e ? copy(e.v) : null; },
    async set(k, v, o = {}) { if (o.nx && live(k)) return false; m.set(k, { v: copy(v), exp: o.ex ? now() + o.ex * 1000 : 0 }); return true; },
    async del(k) { m.delete(k); },
    async mget(ks) { return ks.map(k => { const e = live(k); return e ? copy(e.v) : null; }); },
    async scan(match) { const pre = match.replace(/\*$/, ''); return [...m.keys()].filter(k => k.startsWith(pre) && live(k)); },
    async incr(k) { const e = live(k); const n = (e ? Number(e.v) : 0) + 1; m.set(k, { v: n, exp: e ? e.exp : 0 }); return n; },
    async expire(k, s) { const e = live(k); if (e) e.exp = now() + s * 1000; },
    async sadd(k, x) { const e = live(k); const s = new Set(e ? e.v : []); s.add(x); m.set(k, { v: [...s], exp: e ? e.exp : 0 }); },
    async srem(k, x) { const e = live(k); if (!e) return; e.v = e.v.filter(y => y !== x); },
    async smembers(k) { const e = live(k); return e ? [...e.v] : []; },
    async sismember(k, x) { const e = live(k); return !!e && e.v.includes(x); },
    // sorted sets: v = {member: score}; ties sort by member, like Redis
    async zadd(k, score, member, o = {}) {
      const e = live(k), z = e ? e.v : {}, cur = z[member];
      if (cur != null && ((o.gt && score <= cur) || (o.lt && score >= cur))) return 0;
      z[member] = score; m.set(k, { v: z, exp: e ? e.exp : 0 }); return cur == null ? 1 : 0;
    },
    async zscore(k, x) { const e = live(k); return e && e.v[x] != null ? e.v[x] : null; },
    async zmscore(k, xs) { const e = live(k); return xs.map(x => e && e.v[x] != null ? e.v[x] : null); },
    async zrem(k, x) { const e = live(k); if (!e || e.v[x] == null) return 0; delete e.v[x]; return 1; },
    async zcard(k) { const e = live(k); return e ? Object.keys(e.v).length : 0; },
    async zrange(k, start, stop, o = {}) {
      const e = live(k); if (!e) return [];
      let rows = Object.entries(e.v).map(([member, score]) => ({ member, score }))
        .sort((a, b) => a.score - b.score || (a.member < b.member ? -1 : a.member > b.member ? 1 : 0));
      if (o.rev) rows.reverse();
      return rows.slice(start, stop < 0 ? rows.length + stop + 1 : stop + 1);
    },
    async zrank(k, x, o = {}) { const rows = await this.zrange(k, 0, -1, o); const i = rows.findIndex(r => r.member === x); return i < 0 ? null : i; },
    async hset(k, f, val) { const e = live(k), h = e ? e.v : {}; h[f] = val; m.set(k, { v: h, exp: e ? e.exp : 0 }); },
    async hgetall(k) { const e = live(k); return e && Object.keys(e.v).length ? copy(e.v) : null; },
    async hdel(k, f) { const e = live(k); if (e) delete e.v[f]; },
    async hmget(k, fs) { const e = live(k); return fs.map(f => e && e.v[f] != null ? e.v[f] : null); },
  };
}
