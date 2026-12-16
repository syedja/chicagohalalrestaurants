import Link from 'next/link'
import restaurants from '@/app/data/restaurants.json'
import CertBadge from '@/components/CertBadge'
import { FeedbackButton } from '@/components/FeedbackForms'
import { CERT_BODIES, RECHECK_MONTHS, isCertified } from '@/lib/restaurants'
import styles from './verify.module.css'

export const metadata = {
  title: 'How we verify Zabihah halal | Chicago Halal Restaurants',
  description:
    'How Chicago Halal Restaurants confirms Zabihah certificates with HFSAA, HMS and IFANCA. Verification is free for every restaurant and can never be bought.',
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/how-we-verify' },
}

const steps = [
  {
    title: 'The owner sends us their certificate',
    body: 'A photo or PDF of the current certificate, by WhatsApp or email. Anyone can also tip us off about a certified place.',
  },
  {
    title: 'We confirm it with the certifier',
    body: "We check the certificate against the certifier's own records, not just the paper on the wall.",
  },
  {
    title: 'We record what we found',
    body: 'The certifier, the certificate number when there is one, what it covers (for example all meat, or chicken only) and the date we checked.',
  },
  {
    title: 'The badge goes live',
    body: 'Only then does the listing show the Zabihah certified badge, with the certifier and the date we checked it.',
  },
]

export default function HowWeVerify() {
  const certified = restaurants.filter(isCertified).length
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.h1}>How we verify Zabihah halal</h1>
          <p className={styles.lead}>
            A Zabihah badge on this site means we confirmed the restaurant&apos;s certificate with the certifier
            and wrote down the date. Verification is free for every restaurant, and it is never for sale.
          </p>
        </div>
      </header>

      <div className={styles.body}>
        <section className={styles.card}>
          <h2 className={styles.h2}>The two badges</h2>
          <div className={styles.badgeRow}>
            <CertBadge certified body="HFSAA" compact />
            <p>
              <strong>Zabihah certified.</strong> We confirmed the certificate with the certifier named on the
              badge. The date shows when we last checked.
            </p>
          </div>
          <div className={styles.badgeRow}>
            <CertBadge certified={false} compact />
            <p>
              <strong>Halal, not yet verified.</strong> The restaurant is listed as halal, but we haven&apos;t
              seen a certificate yet. Please ask the restaurant before ordering.
            </p>
          </div>
          <p className={styles.note}>
            Right now {certified} of {restaurants.length} listings carry the Zabihah certified badge.
          </p>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>Certifiers we accept</h2>
          <ul className={styles.certList}>
            {CERT_BODIES.map((c) => (
              <li key={c.name}>
                <strong>{c.name}</strong> <span>{c.full}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>How it works</h2>
          <ol className={styles.steps}>
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className={styles.stepN} aria-hidden="true">{i + 1}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>How often we recheck</h2>
          <p>
            Every {RECHECK_MONTHS} months, and sooner if a certificate expires or someone reports a problem. If we
            can&apos;t confirm a certificate is still valid, the listing goes back to &quot;not yet verified&quot;
            until we can.
          </p>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>Free, and never for sale</h2>
          <p>
            Every halal restaurant can be listed and verified at no cost. Paid Featured and Premium plans buy
            visibility, like photos and placement. They never buy or speed up a badge, and a paid listing without a
            confirmed certificate still shows &quot;not yet verified&quot;.
          </p>
        </section>

        <section className={`${styles.card} ${styles.cta}`}>
          <h2 className={styles.h2}>Own a certified restaurant?</h2>
          <p>
            Send us a photo of your certificate on WhatsApp and we&apos;ll take it from there.
          </p>
          <div className={styles.actions}>
            <a className={styles.btn} href="https://wa.me/16302104365" target="_blank" rel="noopener noreferrer">
              WhatsApp (630) 210-4365
            </a>
            <FeedbackButton kind="report" className={styles.btnGhost}>Report a listing</FeedbackButton>
          </div>
          <p className={styles.small}>
            <Link href="/">Back to all restaurants</Link>
          </p>
        </section>
      </div>
    </main>
  )
}
