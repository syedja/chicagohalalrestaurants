import Link from 'next/link'
import allRestaurants from '@/app/data/restaurants.json'
import CertBadge from '@/components/CertBadge'
import { formatCheckedDate, listingState, prettify, publicRestaurants, todayInChicago } from '@/lib/restaurants'
import { RAMADAN } from '@/lib/siteConfig'
import { RAMADAN_SPONSORS } from '@/lib/sponsors'
import { verifyIndex, verifyPath } from '@/lib/verify'
import styles from '../how-we-verify/verify.module.css'

export const revalidate = 86400

export const metadata = {
  title: `Ramadan ${RAMADAN.year} halal guide: Zabihah certified restaurants in Chicago | Chicago Halal Restaurants`,
  description: `Plan iftar and Eid in Chicagoland with restaurants certified by HMS or HFSAA, each matched to the certifier's record. Ramadan ${RAMADAN.year} is expected to begin around ${formatCheckedDate(RAMADAN.expectedStart)}.`,
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/ramadan' },
}

export default function RamadanGuide() {
  const today = todayInChicago()
  const shown = publicRestaurants(allRestaurants, today)
  const slugByRestaurant = new Map([...verifyIndex(allRestaurants, today).entries()].map(([s, r]) => [r, s]))

  // Sponsors: only restaurants listed today, in the order they were added.
  const sponsors = RAMADAN_SPONSORS
    .map((s) => ({ ...s, r: shown.find((r) => r.name === s.name) }))
    .filter((s) => s.r && listingState(s.r, today) === 'listed')
    .slice(0, RAMADAN.slots)

  // Main guide: every listed restaurant, grouped by area, alphabetical.
  // Paying never changes this list or its order.
  const byArea = new Map()
  for (const r of [...shown].sort((a, b) => a.name.localeCompare(b.name))) {
    if (!byArea.has(r.neighborhood)) byArea.set(r.neighborhood, [])
    byArea.get(r.neighborhood).push(r)
  }
  const areas = [...byArea.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.h1}>Ramadan {RAMADAN.year} halal guide</h1>
          <p className={styles.lead}>
            Every restaurant here holds a current HMS or HFSAA Zabihah certificate that we matched to the
            certifier&apos;s own record. Ramadan {RAMADAN.year} is expected to begin around{' '}
            {formatCheckedDate(RAMADAN.expectedStart)}, with Eid al-Fitr around {formatCheckedDate(RAMADAN.expectedEid)},
            depending on moon sighting.
          </p>
        </div>
      </header>

      <div className={styles.body}>
        {sponsors.length > 0 && (
          <section className={`${styles.card} ${styles.cta}`} aria-label="Sponsored">
            <p className={styles.small} style={{ textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 700, margin: 0 }}>
              Sponsored
            </p>
            <h2 className={styles.h2}>This Ramadan&apos;s sponsors</h2>
            <ul className={styles.certList}>
              {sponsors.map((s) => (
                <li key={s.name}>
                  <Link href={verifyPath(slugByRestaurant.get(s.r))}><strong>{s.r.name}</strong></Link>{' '}
                  <span>{s.line || s.r.town || ''}</span>
                </li>
              ))}
            </ul>
            <p className={styles.small}>
              Sponsors are certified restaurants from this guide. Sponsoring doesn&apos;t change anyone&apos;s badge or
              place in the list below.
            </p>
          </section>
        )}

        <section className={styles.card}>
          <h2 className={styles.h2}>Before you go</h2>
          <p>
            Iftar times bring crowds. Call ahead for large groups, and ask about iftar menus or catering directly with
            the restaurant. Tap any name to see its certificate, which meats it covers, and when we last checked it.
          </p>
        </section>

        {areas.map(([area, list]) => (
          <section key={area} className={styles.card}>
            <h2 className={styles.h2}>{prettify(area)} ({list.length})</h2>
            <ul className={styles.certList}>
              {list.map((r) => {
                const slug = slugByRestaurant.get(r)
                return (
                  <li key={slug || r.name}>
                    {slug ? <Link href={verifyPath(slug)}><strong>{r.name}</strong></Link> : <strong>{r.name}</strong>}{' '}
                    <span>{r.address}</span>{' '}
                    <CertBadge r={r} compact rechecking={listingState(r, today) === 'rechecking'} />
                  </li>
                )
              })}
            </ul>
          </section>
        ))}

        <p className={styles.small}>
          Restaurant owner? <Link href="/advertise#ramadan">Ramadan sponsor spots</Link> are open to certified, listed
          restaurants. Listing itself is always free.
        </p>
      </div>
    </main>
  )
}
