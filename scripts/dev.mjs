// Local dev/test server: serves the static game and runs /api/* on an in-memory database.
// A request with header `x-test-fail: 1` gets a 503, so tests can pretend the server is down.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeDb } from '../lib/fakedb.mjs';
import { runRoute, toReq } from '../lib/http.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
const ROUTES = { player: ['players.mjs', 'playerRoute'], recover: ['players.mjs', 'recoverRoute'], match: ['matches.mjs', 'matchRoute'], matches: ['matches.mjs', 'listRoute'], board: ['boards.mjs', 'boardRoute'], round: ['rounds.mjs', 'roundRoute'], friends: ['friends.mjs', 'friendsRoute'], push: ['push.mjs', 'pushRoute'], stats: ['stats.mjs', 'statsRoute'] };
process.env.SOL_DEV_FAST = '1';
// alerts: throwaway keys for local tests, and a push service that sends nothing
import webpush from 'web-push';
import { setSender } from '../lib/push.mjs';
if (!process.env.VAPID_PUBLIC_KEY) { const k = webpush.generateVAPIDKeys(); process.env.VAPID_PUBLIC_KEY = k.publicKey; process.env.VAPID_PRIVATE_KEY = k.privateKey; }
setSender(async () => {});   // scripted test rounds finish instantly; the real server checks play time
const db = fakeDb();

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const f = u.pathname.match(/^\/f\/([A-Za-z0-9]+)$/);
  if (f) { res.writeHead(302, { Location: `/?f=${f[1]}` }); return res.end(); }
  const m = u.pathname.match(/^\/m\/([A-Za-z0-9]+)$/);
  if (m) { res.writeHead(302, { Location: `/?m=${m[1]}` }); return res.end(); }
  const api = u.pathname.match(/^\/api\/(\w+)$/);
  if (api) {
    if (req.headers['x-test-fail'] === '1') { res.writeHead(503); return res.end('{"error":"down"}'); }
    const r = ROUTES[api[1]];
    if (!r) { res.writeHead(404); return res.end('{}'); }
    let body = ''; for await (const c of req) body += c;
    const mod = await import(`../lib/${r[0]}`);
    // Each local request counts as its own address so tests that make many players don't hit the per-address limits.
    const headers = { ...req.headers, 'x-forwarded-for': `dev-${Math.random()}` };
    const out = await runRoute(mod[r[1]], db, toReq({ method: req.method, url: req.url, headers, body }));
    res.writeHead(out.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(out.body));
  }
  const path = normalize(join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname)));
  if (!path.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const f = await readFile(path); res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(f); }
  catch { res.writeHead(404); res.end(); }
}).listen(Number(process.env.PORT || 8124), () => console.log('dev server on', process.env.PORT || 8124));
