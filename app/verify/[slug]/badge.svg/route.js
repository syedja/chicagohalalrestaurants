import allRestaurants from '@/app/data/restaurants.json'
import { listingState, todayInChicago } from '@/lib/restaurants'
import { verifyIndex } from '@/lib/verify'

// The website badge owners embed. It is drawn from today's data, so it turns
// amber when a certificate date passes and disappears (404) if the restaurant
// leaves the list. No tracking, no script: a plain image.
export const revalidate = 86400
export const dynamicParams = false

export async function generateStaticParams() {
  return [...verifyIndex(allRestaurants).keys()].map((slug) => ({ slug }))
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function fit(name, max = 30) {
  return name.length > max ? `${name.slice(0, max - 1).trimEnd()}…` : name
}

export async function GET(_request, { params }) {
  const { slug } = await params
  const r = verifyIndex(allRestaurants).get(slug)
  if (!r) return new Response('Not found', { status: 404 })

  const rechecking = listingState(r, todayInChicago()) === 'rechecking'
  const bg = rechecking ? '#fffbeb' : '#14352a'
  const border = rechecking ? '#b45309' : '#c9a227'
  const main = rechecking ? '#92400e' : '#f7f3e8'
  const accent = rechecking ? '#b45309' : '#e5cd7d'
  const line1 = rechecking ? `Certificate being rechecked · ${r.certBody}` : `Zabihah certified · ${r.certBody}`

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="84" viewBox="0 0 260 84" role="img" aria-label="${esc(`${r.name}: ${line1}`)}">
  <rect x="1" y="1" width="258" height="82" rx="12" fill="${bg}" stroke="${border}" stroke-width="2"/>
  <text x="16" y="28" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="700" fill="${accent}">${esc(line1)}</text>
  <text x="16" y="49" font-family="Inter, Arial, sans-serif" font-size="13" fill="${main}">${esc(fit(r.name))}</text>
  <text x="16" y="70" font-family="Inter, Arial, sans-serif" font-size="11" fill="${main}" opacity="0.85">Checked by ChicagoHalalRestaurants.com</text>
</svg>`

  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  })
}
