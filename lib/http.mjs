// Turns a route function `async (db, req) => {status, body}` into a Vercel Function.
import { HttpError } from './util.mjs';

export async function runRoute(routeFn, db, req) {
  try { return await routeFn(db, req); }
  catch (e) {
    if (e instanceof HttpError) return { status: e.status, body: { error: e.code } };
    console.error(e); return { status: 500, body: { error: 'server' } };
  }
}
export function toReq({ method, url, headers, body }) {
  const u = new URL(url, 'http://x');
  const h = k => headers[k] ?? headers[k.toLowerCase()];
  let b = body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  return {
    method, query: Object.fromEntries(u.searchParams), body: b && typeof b === 'object' ? b : {},
    key: h('x-player-key') || null,
    ip: String(h('x-forwarded-for') || '').split(',')[0].trim() || 'local',
  };
}
export function vercelHandler(routeFn, getDb) {
  return async (req, res) => {
    const { realDb } = await import('./db.mjs');
    const r = await runRoute(routeFn, (getDb || realDb)(), toReq(req));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    res.statusCode = r.status; res.end(JSON.stringify(r.body));
  };
}
