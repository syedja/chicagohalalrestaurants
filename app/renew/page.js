import Link from 'next/link'
import allRestaurants from '@/app/data/restaurants.json'
import { FeedbackButton } from '@/components/FeedbackForms'
import { publicRestaurants, todayInChicago } from '@/lib/restaurants'
import styles from '../how-we-verify/verify.module.css'

export const revalidate = 86400

export const metadata = {
  title: 'Renew your listing after a new certificate | Chicago Halal Restaurants',
  description:
    'When your HMS certificate date passes, your listing shows "being rechecked". Send your new certificate and we restore the badge for free.',
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/renew' },
}

export default function Renew() {
  const today = todayInChicago()
  const shown = publicRestaurants(allRestaurants, today)
  const endingThisYear = shown.filter((r) => r.certValidThrough && r.certValidThrough.slice(0, 4) === today.slice(0, 4)).length

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.h1}>Renewing your certificate</h1>
          <p className={styles.lead}>
            Your listing stays up while we recheck. Send us the new certificate and we restore your badge, free.
          </p>
        </div>
      </header>

      <div className={styles.body}>
        <section className={styles.card}>
          <h2 className={styles.h2}>What happens when a date passes</h2>
          <ol className={styles.steps}>
            <li>
              <span className={styles.stepN}>1</span>
              <div>
                <h3>Your date passes</h3>
                <p>The day after your valid-through date, your listing changes to &quot;Certification being rechecked&quot;. It is not removed.</p>
              </div>
            </li>
            <li>
              <span className={styles.stepN}>2</span>
              <div>
                <h3>You send your new certificate</h3>
                <p>Use the form below, or message us on WhatsApp.</p>
              </div>
            </li>
            <li>
              <span className={styles.stepN}>3</span>
              <div>
                <h3>We match it to the certifier&apos;s own record</h3>
                <p>HMS usually publishes the new date on its site. A certificate photo alone isn&apos;t enough.</p>
              </div>
            </li>
            <li>
              <span className={styles.stepN}>4</span>
              <div>
                <h3>Your badge comes back</h3>
                <p>The new date shows on the directory, your check page and your website badge.</p>
              </div>
            </li>
          </ol>
          {endingThisYear > 0 && (
            <p className={styles.small}>{endingThisYear} listed restaurants have a certificate date ending this year.</p>
          )}
        </section>

        <section className={`${styles.card} ${styles.cta}`}>
          <h2 className={styles.h2}>Send your new certificate</h2>
          <p>Include the certificate number and the new valid-through date if you have them. This never costs anything.</p>
          <div className={styles.actions}>
            <FeedbackButton kind="renewal" className={styles.btn}>Send your new certificate</FeedbackButton>
            <a className={styles.btnGhost} href="https://wa.me/16302104365" target="_blank" rel="noopener noreferrer">
              WhatsApp (630) 210-4365
            </a>
          </div>
          <p className={styles.small}>
            While you&apos;re here, get your free <Link href="/badge-kit">certified badge kit</Link>.
          </p>
        </section>
      </div>
    </main>
  )
}
