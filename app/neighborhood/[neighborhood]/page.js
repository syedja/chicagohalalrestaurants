import allRestaurants from '../../data/restaurants.json'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { claimHref } from '@/lib/siteConfig'
import CertBadge from '@/components/CertBadge'
import { formatMeats, listingState, publicRestaurants, todayInChicago } from '@/lib/restaurants'
import { areaRedirectPath } from '@/lib/areas'

// Only certified (HMS or HFSAA) listings appear. Rebuilt daily so expiry dates
// apply: the list and the "being rechecked" note use today's Chicago date at
// render time, not the date the server started.
export const revalidate = 86400

export async function generateStaticParams() {
  const restaurants = publicRestaurants(allRestaurants)
  const neighborhoods = [...new Set(restaurants.map(r => r.neighborhood))]
  return neighborhoods.map(n => ({ neighborhood: n }))
}

export async function generateMetadata({ params }) {
  const { neighborhood } = await params
  const n = neighborhood.replace(/-/g, ' ').replace(/\b\w/g, x => x.toUpperCase())
  return {
    title: `Halal Restaurants in and near ${n} | Chicago Halal Restaurants`,
    description: `Zabihah-certified halal restaurants in and near ${n}, each matched to the HMS or HFSAA record.`,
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

  return (
    <main style={{ maxWidth: '860px', margin: '0 auto', padding: '2rem 1rem', fontFamily: 'system-ui, sans-serif' }}>
      <Link href="/" style={{ color: '#16a34a', textDecoration: 'none', fontSize: '0.9rem' }}>← Back to Home</Link>
      <h1 style={{ fontSize: '2rem', fontWeight: '800', color: '#111', margin: '1rem 0 0.25rem' }}>
        Zabihah-Certified Halal Restaurants in and near {n}
      </h1>
      <p style={{ color: '#555', marginBottom: '2rem' }}>
        {results.length} {results.length === 1 ? 'restaurant' : 'restaurants'} checked against the HMS or HFSAA list.{' '}
        <Link href="/how-we-verify" style={{ color: '#16a34a' }}>How we verify</Link>
      </p>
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
      <div style={{ marginTop: '2rem', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '1.5rem', textAlign: 'center' }}>
        <p style={{ margin: '0 0 0.75rem', fontWeight: '600', color: '#15803d' }}>🍽️ Own a restaurant in {n}?</p>
        <Link href="/advertise" style={{ display: 'inline-block', background: '#16a34a', color: '#fff', padding: '0.6rem 1.5rem', borderRadius: '8px', textDecoration: 'none', fontWeight: '600' }}>
          Get Featured →
        </Link>
      </div>
    </main>
  )
}