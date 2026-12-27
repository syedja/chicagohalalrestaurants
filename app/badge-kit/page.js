import Link from 'next/link'
import allRestaurants from '@/app/data/restaurants.json'
import { FeedbackButton } from '@/components/FeedbackForms'
import { CERT_BODIES, listingState, todayInChicago } from '@/lib/restaurants'
import { verifyIndex, verifyPath } from '@/lib/verify'
import styles from '../how-we-verify/verify.module.css'

export const revalidate = 86400

const certNames = CERT_BODIES.map((c) => c.name).join(' or ')

export const metadata = {
  title: 'Free certified badge kit for owners | Chicago Halal Restaurants',
  description:
    'Free for every listed restaurant: a website badge and a certificate check page diners can open, showing your current HMS or HFSAA status.',
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/badge-kit' },
}

export default function BadgeKit() {
  const today = todayInChicago()
  const rows = [...verifyIndex(allRestaurants, today).entries()]
    .map(([slug, r]) => ({ slug, name: r.name, town: r.town || '', rechecking: listingState(r, today) === 'rechecking' }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.town.localeCompare(b.town))

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.h1}>Free certified badge kit</h1>
          <p className={styles.lead}>
            Every listed restaurant gets its own certificate check page. Diners open it to see your {certNames} record,
            the date we last checked it, and which meats it covers. The kit is free and never tied to a paid plan.
          </p>
        </div>
      </header>

      <div className={styles.body}>
        <section className={styles.card}>
          <h2 className={styles.h2}>What&apos;s in the kit</h2>
          <ol className={styles.steps}>
            <li>
              <span className={styles.stepN}>1</span>
              <div>
                <h3>Your check page</h3>
                <p>A page at chicagohalalrestaurants.com/verify/your-restaurant that always shows today&apos;s status. If a certificate date passes, it says so; if a restaurant leaves the list, the page goes away. That is what makes it worth trusting.</p>
              </div>
            </li>
            <li>
              <span className={styles.stepN}>2</span>
              <div>
                <h3>Website badge</h3>
                <p>A small image for your own website that links to your check page and updates itself. Copy the code from your check page.</p>
              </div>
            </li>
            <li>
              <span className={styles.stepN}>3</span>
              <div>
                <h3>Window sticker</h3>
                <p>A sticker with a QR code that opens your check page, for your door or counter. We&apos;ll announce when stickers are ready.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className={`${styles.card} ${styles.cta}`}>
          <h2 className={styles.h2}>Renewing your certificate?</h2>
          <p>
            Most HMS certificates on our list run to December 31. Send us your new one and we&apos;ll restore your
            badge once we match it to the certifier&apos;s record. <Link href="/renew">How renewal works</Link>.
          </p>
          <div className={styles.actions}>
            <FeedbackButton kind="renewal" className={styles.btn}>Send your new certificate</FeedbackButton>
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>Find your check page ({rows.length})</h2>
          <ul className={styles.certList}>
            {rows.map((row) => (
              <li key={row.slug}>
                <Link href={verifyPath(row.slug)}><strong>{row.name}</strong></Link>{' '}
                <span>{row.town}{row.rechecking ? ' · being rechecked' : ''}</span>
              </li>
            ))}
          </ul>
          <p className={styles.small}>
            Not on this list? Only restaurants with a confirmed {certNames} certificate get a check page.{' '}
            <FeedbackButton kind="certificate" className={styles.linkButton}>Send a certificate</FeedbackButton> to be
            listed for free.
          </p>
        </section>
      </div>
    </main>
  )
}
