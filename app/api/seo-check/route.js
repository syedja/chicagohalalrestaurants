import { analyze, UserError } from '@/lib/openseo/index.js';

export const runtime = 'nodejs';
export const maxDuration = 30;

// Light per-instance rate limit: 8 checks per IP per 10 minutes.
const WINDOW_MS = 10 * 60 * 1000;
const LIMIT = 8;
const hits = new Map();

function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= LIMIT) { hits.set(ip, list); return true; }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return false;
}

export async function POST(request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) {
    return Response.json({ error: 'You have run a lot of checks. Please wait a few minutes and try again.' }, { status: 429 });
  }
  let body;
  try { body = await request.json(); } catch { body = {}; }
  try {
    const report = await analyze(body.url, { city: 'chicago' });
    return Response.json(report, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 400 });
    console.error('seo-check failed', e);
    return Response.json({ error: 'Something went wrong while checking that website. Please try again.' }, { status: 500 });
  }
}
