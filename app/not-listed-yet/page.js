import Link from 'next/link'
import restaurants from '@/app/data/restaurants.json'
import CertBadge from '@/components/CertBadge'
import { FeedbackButton } from '@/components/FeedbackForms'
import { CERT_BODIES, notListedRestaurants, publicRestaurants } from '@/lib/restaurants'
import styles from '../how-we-verify/verify.module.css'

export const revalidate = 86400

export const metadata = {
  title: 'Not listed yet | Chicago Halal Restaurants',
  description:
    'Halal places in Chicagoland where we have not confirmed an HMS or HFSAA certificate yet. Owners can send a certificate to be listed for free.',
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/not-listed-yet' },
  // Kept out of search results so a restaurant's name search doesn't land here.
  robots: { index: false, follow: true },
}

const certNames = CERT_BODIES.map((c) => c.name).join(' or ')

export default function NotListedYet() {
  const listedCount = publicRestaurants(restaurants).length
  const places = notListedRestaurants(restaurants)
    .map((r) => ({ name: r.name, address: r.address }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.h1}>Not listed yet</h1>
          <p className={styles.lead}>
            We list only restaurants whose {certNames} certificate we have matched to the certifier&apos;s own
            record. The places below are known halal spots where we have no certificate confirmed yet.
          </p>
        </div>
      </header>

      <div className={styles.body}>
        <section className={styles.card}>
          <h2 className={styles.h2}>What this means</h2>
          <p>
            Being on this page is not a judgment about a restaurant&apos;s food. It means one of three things: the
            restaurant isn&apos;t certified by {certNames}, its certificate has lapsed, or we simply haven&apos;t
            finished checking it yet. We are working through this list now, and places move to the{' '}
            <Link href="/">main directory</Link> as soon as their certificate is confirmed. Right now{' '}
            {listedCount} restaurants are listed.
          </p>
          <div className={styles.badgeRow}>
            <CertBadge certified={false} compact />
            <p>The label we use for every place on this page.</p>
          </div>
        </section>

        <section className={`${styles.card} ${styles.cta}`}>
          <h2 className={styles.h2}>Own one of these restaurants?</h2>
          <p>
            If you hold a current {certNames} certificate, send it to us. We match it to the certifier&apos;s
            record and list you for free. Listing is never for sale.
          </p>
          <div className={styles.actions}>
            <FeedbackButton kind="certificate" className={styles.btn}>Send a certificate</FeedbackButton>
            <a className={styles.btnGhost} href="https://wa.me/16302104365" target="_blank" rel="noopener noreferrer">
              WhatsApp (630) 210-4365
            </a>
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>No certificate confirmed yet ({places.length})</h2>
          <ul className={styles.certList}>
            {places.map((p, i) => (
              <li key={`${p.name}-${i}`}>
                <strong>{p.name}</strong> <span>{p.address}</span>
              </li>
            ))}
          </ul>
          <p className={styles.small}>
            Something here is wrong? <FeedbackButton kind="report" className={styles.linkButton}>Tell us</FeedbackButton>.
          </p>
        </section>
      </div>
    </main>
  )
}
