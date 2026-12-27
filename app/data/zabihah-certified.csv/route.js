import restaurants from '@/app/data/restaurants.json'
import { publicDataRows } from '@/lib/publicData'

export const revalidate = 86400

function cell(v) {
  const s = Array.isArray(v) ? v.join('; ') : v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function GET() {
  const rows = publicDataRows(restaurants)
  const cols = ['name', 'address', 'town', 'status', 'certifier', 'certificate_number', 'valid_through', 'certified_meats', 'also_certified_by', 'last_verified', 'evidence_url']
  const lines = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))]
  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8' },
  })
}
