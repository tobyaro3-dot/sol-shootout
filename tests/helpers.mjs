import { fakeDb } from '../lib/fakedb.mjs';
import { runRoute } from '../lib/http.mjs';
import { playerRoute } from '../lib/players.mjs';
import { matchRoute } from '../lib/matches.mjs';

let ipn = 0;
export function world() {
  let now = Date.now();
  const db = fakeDb({ now: () => now });
  const w = {
    db, advance: s => { now += s * 1000; },
    async player(adj = 'Swift', noun = 'Striker', num = 1 + (ipn % 99)) {
      const r = await runRoute(playerRoute, db, { method: 'POST', body: { adj, noun, num }, ip: `ip${++ipn}`, query: {} });
      if (r.status !== 201) throw new Error('player ' + JSON.stringify(r));
      return { key: r.body.key, name: r.body.player.name };
    },
    me: async p => (await runRoute(playerRoute, db, { method: 'GET', key: p.key, query: {}, body: {}, ip: 'x' })).body.player,
    create: (p, body) => runRoute(matchRoute, db, { method: 'POST', key: p.key, body, query: {}, ip: 'x' }),
    get: (p, id) => runRoute(matchRoute, db, { method: 'GET', key: p ? p.key : null, body: {}, query: { id }, ip: 'x' }),
    async play(p, id, result) { await w.act(p, id, { action: 'start' }); return w.act(p, id, { action: 'result', result }); },
    act: (p, id, body) => runRoute(matchRoute, db, { method: 'POST', key: p.key, body, query: { id }, ip: 'x' }),
  };
  return w;
}
