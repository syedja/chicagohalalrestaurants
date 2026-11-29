// Per-restaurant page at /{slug}, e.g. /sabri-nihari.
//
// Why this file lives in app/[cuisine]/ and not app/[slug]/: Next.js does not
// allow two different dynamic folder names at the same level, and
// app/[cuisine]/[neighborhood] already exists. So the one-segment URL /{x}
// is handled here, and "cuisine" in this file is really the restaurant slug.
// The two-segment pages (/pakistani/devon-ave) are unaffected.
//
// Only restaurants with a "slug" in app/data/restaurants.json get a page; see
// lib/restaurants.js for the fields. Any other /{x} is a 404.

import { notFound } from 'next/navigation'
import Link from 'next/link'
import restaurants from '../data/restaurants.json'
import { toLabel } from '@/app/lib/schema'
import { claimHref } from '@/lib/siteConfig'
import {
  restaurantsWithPages, findBySlug, photoList, weeklyHours,
  mapsSearchUrl, mapsDirectionsUrl,
} from '@/lib/restaurants'

const SITE_URL = 'https://www.chicagohalalrestaurants.com'
const GREEN = '#16a34a'

// Only the slugs listed by generateStaticParams exist; anything else is a 404.
export const dynamicParams = false

export async function generateStaticParams() {
  return restaurantsWithPages(restaurants).map((r) => ({ cuisine: r.slug }))
}

export async function generateMetadata({ params }) {
  const { cuisine: slug } = await params
  const r = findBySlug(restaurants, slug)
  if (!r) return {}
  const url = `${SITE_URL}/${r.slug}`
  const area = toLabel(r.neighborhood || 'chicago')
  const firstPhoto = photoList(r)[0]
  return {
    title: `${r.name} | Halal ${toLabel(r.cuisine || '')} in ${area}`,
    description: `${r.name}: halal ${toLabel(r.cuisine || '').toLowerCase()} food at ${r.address}. Hours, photos, map and ordering.`,
    alternates: { canonical: url },
    openGraph: { url, ...(firstPhoto && { images: [absolute(firstPhoto.src)] }) },
  }
}

function absolute(src) {
  return /^https?:\/\//i.test(src) ? src : `${SITE_URL}${src.startsWith('/') ? '' : '/'}${src}`
}

function restaurantSchema(r, photos) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: r.name,
    url: `${SITE_URL}/${r.slug}`,
    ...(r.cuisine && { servesCuisine: toLabel(r.cuisine) }),
    ...(r.address && {
      address: { '@type': 'PostalAddress', streetAddress: r.address, addressRegion: 'IL', addressCountry: 'US' },
    }),
    ...(r.phone && { telephone: r.phone }),
    ...(photos.length && { image: photos.map((p) => absolute(p.src)) }),
  }
}

const button = {
  display: 'inline-block', padding: '0.7rem 1.4rem', borderRadius: '8px',
  textDecoration: 'none', fontWeight: '600', fontSize: '0.95rem',
}
const primaryButton = { ...button, background: GREEN, color: '#fff' }
const secondaryButton = { ...button, background: '#fff', color: GREEN, border: `1px solid ${GREEN}` }
const sectionTitle = { fontSize: '1.15rem', fontWeight: '700', color: '#111', margin: '2rem 0 0.75rem' }

export default async function RestaurantPage({ params }) {
  const { cuisine: slug } = await params
  const r = findBySlug(restaurants, slug)
  if (!r) notFound()

  const photos = photoList(r)
  const hours = weeklyHours(r.hours_json)
  const tel = r.phone ? `tel:${String(r.phone).replace(/[^\d+]/g, '')}` : null
  const halalLabel = r.zabihah_confirmed ? 'Zabihah Halal Certified' : r.certified_halal ? 'Halal' : null

  return (
    <main
      data-restaurant={r.name}
      style={{ maxWidth: '860px', margin: '0 auto', padding: '2rem 1rem', fontFamily: 'system-ui, sans-serif' }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantSchema(r, photos)) }}
      />

      <Link href="/" style={{ color: GREEN, textDecoration: 'none', fontSize: '0.9rem' }}>← All halal restaurants</Link>

      <h1 style={{ fontSize: '2rem', fontWeight: '800', color: '#111', margin: '1rem 0 0.35rem' }}>{r.name}</h1>
      <p style={{ margin: '0 0 0.35rem', color: '#555' }}>
        {[r.cuisine && toLabel(r.cuisine), r.neighborhood && toLabel(r.neighborhood)].filter(Boolean).join(' · ')}
        {typeof r.rating === 'number' && <span style={{ color: '#f59e0b', fontWeight: '600' }}> · ★ {r.rating.toFixed(1)}</span>}
      </p>
      {halalLabel && <p style={{ margin: 0, fontSize: '0.9rem', color: '#15803d' }}>✅ {halalLabel}</p>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', margin: '1.5rem 0 0' }}>
        {r.order_url && (
          <a href={r.order_url} target="_blank" rel="noopener noreferrer" style={primaryButton} data-track="order_click">
            Order online →
          </a>
        )}
        {tel && <a href={tel} style={secondaryButton}>Call {r.phone}</a>}
        {r.address && (
          <a href={mapsDirectionsUrl(r.address)} target="_blank" rel="noopener noreferrer" style={secondaryButton}>
            Get directions
          </a>
        )}
      </div>

      {photos.length > 0 && (
        <>
          <h2 style={sectionTitle}>Photos</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.75rem' }}>
            {photos.map((p, i) => (
              // Plain <img>: photos are shown as uploaded, without Vercel image optimization.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={p.src}
                alt={p.alt || `${r.name} photo ${i + 1}`}
                loading={i < 2 ? 'eager' : 'lazy'}
                style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: '10px', background: '#f3f4f6' }}
              />
            ))}
          </div>
        </>
      )}

      {hours.length > 0 && (
        <>
          <h2 style={sectionTitle}>Hours</h2>
          <table style={{ borderCollapse: 'collapse', fontSize: '0.95rem', color: '#333' }}>
            <tbody>
              {hours.map((h) => (
                <tr key={h.day}>
                  <td style={{ padding: '0.3rem 1.5rem 0.3rem 0', fontWeight: '600' }}>{h.day}</td>
                  <td style={{ padding: '0.3rem 0', color: h.text === 'Closed' ? '#888' : '#333' }}>{h.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ fontSize: '0.8rem', color: '#888', marginTop: '0.5rem' }}>
            Hours can change on holidays and during Ramadan. Call ahead to be sure.
          </p>
        </>
      )}

      {r.address && (
        <>
          <h2 style={sectionTitle}>Location</h2>
          <p style={{ margin: '0 0 0.75rem', color: '#333' }}>📍 {r.address}</p>
          <a href={mapsSearchUrl(r.address)} target="_blank" rel="noopener noreferrer" style={{ color: GREEN, fontWeight: '600' }}>
            View on Google Maps →
          </a>
        </>
      )}

      <p style={{ marginTop: '3rem', fontSize: '0.8rem' }}>
        <a href={claimHref(r.name)} style={{ color: '#888', textDecoration: 'none' }}>Own this place? Claim or fix it</a>
      </p>
    </main>
  )
}
