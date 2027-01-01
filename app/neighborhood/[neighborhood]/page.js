import allRestaurants from '../../data/restaurants.json'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { claimHref } from '@/lib/siteConfig'
import CertBadge from '@/components/CertBadge'
import { formatCheckedDate, formatMeats, listingState, prettify, publicRestaurants, todayInChicago } from '@/lib/restaurants'
import { NEARBY_AREAS, areaRedirectPath } from '@/lib/areas'

// Only certified (HMS or HFSAA) listings appear. Rebuilt daily so expiry dates
// apply: the list and the "being rechecked" note use today's Chicago date at
// render time, not the date the server started.
export const revalidate = 86400

export async function generateStaticParams() {
  const restaurants = publicRestaurants(allRestaurants)
  const neighborhoods = [...new Set(restaurants.map(r => r.neighborhood))]
  return neighborhoods.map(n => ({ neighborhood: n }))
}

// "in Lombard, IL", "on Devon Ave, Chicago" or "in Chicago, IL".
function placeLabel(slug) {
  if (slug === 'devon-ave') return 'on Devon Ave, Chicago'
  if (slug === 'chicago') return 'in Chicago, IL'
  return `in ${prettify(slug)}, IL`
}

// "A", "A and B", "A, B and C"
function joinList(items) {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

// Search results cut titles past about 60 characters: drop ", IL" when the
// area name is long (e.g. Glendale Heights).
function shortTitle(place, count) {
  const tail = `${count} Checked ${count === 1 ? 'Listing' : 'Listings'}`
  const full = `Halal Restaurants ${place}: ${tail}`
  return full.length <= 60 ? full : `Halal Restaurants ${place.replace(/, IL$/, '')}: ${tail}`
}

export async function generateMetadata({ params }) {
  const { neighborhood } = await params
  const count = publicRestaurants(allRestaurants).filter(r => r.neighborhood === neighborhood).length
  const place = placeLabel(neighborhood)
  // Short titles (under 60 characters) with the live count, so search results
  // show the whole title and how many checked listings the page has.
  // Not "certified": the count includes listings waiting on a renewal.
  return {
    title: shortTitle(place, count),
    description: `${count} halal ${count === 1 ? 'restaurant' : 'restaurants'} ${place}, checked against the HMS or HFSAA Zabihah certified list, with the date we checked.`,
    alternates: { canonical: `https://www.chicagohalalrestaurants.com/neighborhood/${neighborhood}` },
  }
}

export default async function NeighborhoodPage({ params }) {
  const { neighborhood } = await params
  const n = neighborhood.replace(/-/g, ' ').replace(/\b\w/g, x => x.toUpperCase())
  const today = todayInChicago()
  const restaurants = publicRestaurants(allRestaurants, today)
  const results = restaurants.filter(r => r.neighborhood === neighborhood)
  if (results.length === 0) {
    // A page that lost its last listing sends visitors to the closest live page.
    const to = areaRedirectPath(neighborhood, restaurants)
    if (to) permanentRedirect(to)
    notFound()
  }

  const byCuisine = {}
  for (const r of results) {
    if (!byCuisine[r.cuisine]) byCuisine[r.cuisine] = []
    byCuisine[r.cuisine].push(r)
  }

  // Intro facts, all taken from the listing data so every line can be checked.
  const current = results.filter(r => listingState(r, today) === 'listed')
  const recheckCount = results.length - current.length
  const hmsCount = current.filter(r => r.certBody === 'HMS').length
  const hfsaaCount = current.filter(r => r.certBody === 'HFSAA').length
  const certParts = [
    hmsCount && `${hmsCount} by HMS`,
    hfsaaCount && `${hfsaaCount} by HFSAA`,
  ].filter(Boolean)
  const towns = [...new Set(results.map(r => r.town).filter(Boolean))]
    .filter(t => !t.startsWith('Chicago'))
    .sort()
  const showTowns = towns.length > 1 || (towns.length === 1 && towns[0] !== n)
  const lastChecked = results.map(r => r.certCheckedAt).filter(Boolean).sort().pop()
  const cuisineLinks = Object.entries(byCuisine)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([c, list]) => ({ href: `/${c}/${neighborhood}`, label: `${prettify(c)} (${list.length})` }))
  const liveAreas = new Set(restaurants.map(r => r.neighborhood))
  const nearby = (NEARBY_AREAS[neighborhood] || []).filter(a => liveAreas.has(a))

  return (
    <main style={{ maxWidth: '860px', margin: '0 auto', padding: '2rem 1rem', fontFamily: 'system-ui, sans-serif' }}>
      <Link href="/" style={{ color: '#16a34a', textDecoration: 'none', fontSize: '0.9rem' }}>← Back to Home</Link>
      <h1 style={{ fontSize: '2rem', fontWeight: '800', color: '#111', margin: '1rem 0 0.25rem' }}>
        Zabihah-Certified Halal Restaurants in and near {n}
      </h1>
      <div style={{ fontSize: '1rem', lineHeight: '1.7', color: '#444', margin: '0.75rem 0 2rem', padding: '1rem', background: '#f9fafb', borderRadius: '8px', borderLeft: '4px solid #16a34a' }}>
        <p style={{ margin: 0 }}>
          {current.length > 0 && <>
            {current.length} halal {current.length === 1 ? 'restaurant' : 'restaurants'} {placeLabel(neighborhood)}{' '}
            {current.length === 1 ? 'holds' : 'hold'} a current Zabihah certificate ({joinList(certParts)}).
          </>}
          {recheckCount > 0 && <> {recheckCount} more {recheckCount === 1 ? 'is' : 'are'} marked on this page while we recheck the certificate.</>}
          {showTowns && <> This page covers {joinList(towns)}.</>}
          {lastChecked && <> We matched {results.length === 1 ? 'it' : 'each one'} to the certifier&apos;s own record, last checked {formatCheckedDate(lastChecked)}.</>}{' '}
          <Link href="/how-we-verify" style={{ color: '#16a34a' }}>How we verify</Link>
        </p>
        {cuisineLinks.length > 1 && (
          <p style={{ margin: '0.5rem 0 0' }}>
            By cuisine:{' '}
            {cuisineLinks.map((l, i) => (
              <span key={l.href}>{i > 0 && ', '}<Link href={l.href} style={{ color: '#16a34a' }}>{l.label}</Link></span>
            ))}
          </p>
        )}
      </div>
      {Object.entries(byCuisine).map(([cuisine, list]) => (
        <section key={cuisine} style={{ marginBottom: '2.5rem' }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: '700', color: '#111', marginBottom: '1rem', textTransform: 'capitalize' }}>
            {cuisine.replace(/-/g, ' ')} ({list.length})
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {list.map((r, i) => (
              <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '10px', padding: '1rem 1.25rem', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
                <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem', fontWeight: '600', color: '#111' }}>{r.name}</h3>
                <p style={{ margin: '0 0 0.4rem', color: '#555', fontSize: '0.85rem' }}>📍 {r.address}</p>
                <CertBadge r={r} rechecking={listingState(r, today) === 'rechecking'} renewalPending={listingState(r, today) === 'renewal_pending'} />
                {formatMeats(r.certMeats) && (
                  <p style={{ margin: '0.35rem 0 0', color: '#555', fontSize: '0.8rem' }}>Certified meats: {formatMeats(r.certMeats)}</p>
                )}
                <a href={claimHref(r.name)} style={{ display: 'inline-block', marginTop: '0.4rem', fontSize: '0.75rem', color: '#888', textDecoration: 'none' }}>Own this place? Claim or fix it</a>
              </div>
            ))}
          </div>
        </section>
      ))}
      {nearby.length > 0 && (
        <p style={{ marginTop: '2rem', color: '#555' }}>
          Nearby:{' '}
          {nearby.map((a, i) => (
            <span key={a}>{i > 0 && ' · '}<Link href={`/neighborhood/${a}`} style={{ color: '#16a34a' }}>Halal restaurants {placeLabel(a)}</Link></span>
          ))}
        </p>
      )}
      <div style={{ marginTop: '2rem', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
        <p style={{ margin: '0 0 0.75rem', fontWeight: '600', color: '#15803d' }}>🍽️ Own a restaurant in {n}?</p>
        <Link href="/advertise" style={{ display: 'inline-block', background: '#16a34a', color: '#fff', padding: '0.6rem 1.5rem', borderRadius: '8px', textDecoration: 'none', fontWeight: '600' }}>
          Get Featured →
        </Link>
      </div>
    </main>
  )
}