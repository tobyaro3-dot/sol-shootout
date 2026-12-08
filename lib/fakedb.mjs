// In-memory stand-in for Redis with the same small interface as realDb(). Used by tests and scripts/dev.mjs.
export function fakeDb({ now = () => Date.now() } = {}) {
  const m = new Map(); // key -> {v, exp}
  const live = k => { const e = m.get(k); if (!e) return null; if (e.exp && now() >= e.exp) { m.delete(k); return null; } return e; };
  const copy = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
  return {
    async get(k) { const e = live(k); return e ? copy(e.v) : null; },
    async set(k, v, o = {}) { if (o.nx && live(k)) return false; m.set(k, { v: copy(v), exp: o.ex ? now() + o.ex * 1000 : 0 }); return true; },
    async del(k) { m.delete(k); },
    async incr(k) { const e = live(k); const n = (e ? Number(e.v) : 0) + 1; m.set(k, { v: n, exp: e ? e.exp : 0 }); return n; },
    async expire(k, s) { const e = live(k); if (e) e.exp = now() + s * 1000; },
    async sadd(k, x) { const e = live(k); const s = new Set(e ? e.v : []); s.add(x); m.set(k, { v: [...s], exp: e ? e.exp : 0 }); },
    async srem(k, x) { const e = live(k); if (!e) return; e.v = e.v.filter(y => y !== x); },
    async smembers(k) { const e = live(k); return e ? [...e.v] : []; },
  };
}
