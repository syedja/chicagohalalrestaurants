// Homepage visit counter.
// GET  /api/visits  -> { ok, total }            (read only)
// POST /api/visits  -> { ok, total }            (adds one visit, then returns the total)
//
// The browser posts once per tab session (see components/VisitCounter.jsx), so
// reloading the page does not add visits. Obvious bots are not counted.
// Uses the same Postgres database as Studio (DATABASE_URL); no new service.

import { query } from '../../../lib/studio/db'

export const dynamic = 'force-dynamic'

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|curl|wget|python|node-fetch|axios/i

async function ensureTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS site_counters (
      name TEXT PRIMARY KEY,
      value BIGINT NOT NULL DEFAULT 0,
      started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `)
}

async function readTotal() {
  const r = await query("SELECT value FROM site_counters WHERE name = 'home_visits'")
  return Number(r.rows[0]?.value || 0)
}

export async function GET() {
  try {
    await ensureTable()
    return Response.json({ ok: true, total: await readTotal() }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return Response.json({ ok: false }, { status: 503 })
  }
}

export async function POST(request) {
  try {
    await ensureTable()
    const ua = request.headers.get('user-agent') || ''
    if (!ua || BOT.test(ua)) {
      return Response.json({ ok: true, total: await readTotal() }, { headers: { 'Cache-Control': 'no-store' } })
    }
    const r = await query(`
      INSERT INTO site_counters (name, value) VALUES ('home_visits', 1)
      ON CONFLICT (name) DO UPDATE SET value = site_counters.value + 1, updated_at = now()
      RETURNING value
    `)
    return Response.json({ ok: true, total: Number(r.rows[0].value) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return Response.json({ ok: false }, { status: 503 })
  }
}
