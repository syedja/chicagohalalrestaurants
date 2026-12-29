import Link from 'next/link'
import restaurants from '@/app/data/restaurants.json'
import CertBadge from '@/components/CertBadge'
import { FeedbackButton } from '@/components/FeedbackForms'
import { CERT_BODIES, publicRestaurants } from '@/lib/restaurants'
import styles from './verify.module.css'

export const revalidate = 86400

const certNames = CERT_BODIES.map((c) => c.name).join(' and ')

export const metadata = {
  title: 'How we verify Zabihah halal | Chicago Halal Restaurants',
  description:
    'We list only restaurants certified by HMS or HFSAA, matched to the certifier record with the date we checked. Listing is free and can never be bought.',
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/how-we-verify' },
}

const steps = [
  {
    title: 'We start from the certifier, not the restaurant',
    body: 'We read the HMS and HFSAA lists of certified Chicagoland restaurants. Owners and diners can also send us a certificate or a tip.',
  },
  {
    title: "We match each restaurant to the certifier's record",
    body: 'Name and address must match the certifier record. A certificate on the wall alone is not enough.',
  },
  {
    title: 'We record what we found',
    body: 'The certifier, the certificate number and valid-through date when the certifier publishes them, which meats the certificate covers, a link to the record, and the date we checked.',
  },
  {
    title: 'Only then is the restaurant listed',
    body: 'Every listing shows its certifier and the date we checked. Restaurants without a confirmed certificate are not listed.',
  },
]

export default function HowWeVerify() {
  const listed = publicRestaurants(restaurants).length
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.h1}>How we verify Zabihah halal</h1>
          <p className={styles.lead}>
            We list only restaurants certified by {certNames}, and only after we match the certificate to the
            certifier&apos;s own record. Listing is free for every certified restaurant, and it is never for sale.
          </p>
        </div>
      </header>

      <div className={styles.body}>
        <section className={styles.card}>
          <h2 className={styles.h2}>Our rule: hand-slaughtered meat, certified</h2>
          <p>
            We accept certificates from certifiers that require hand slaughter (Zabihah) for the meat they certify.
            Today those are {certNames}. A certificate from any other body is noted, but it does not list a
            restaurant on its own.
          </p>
          <ul className={styles.certList}>
            {CERT_BODIES.map((c) => (
              <li key={c.name}>
                <strong>{c.name}</strong>{' '}
                <span>
                  {c.full} · <a href={c.url} target="_blank" rel="noopener noreferrer">certified list</a>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>What a listing tells you</h2>
          <div className={styles.badgeRow}>
            <CertBadge certified body="HMS" compact />
            <p>
              <strong>Zabihah certified.</strong> We matched the restaurant to the certifier&apos;s list on the date
              shown.
            </p>
          </div>
          <div className={styles.badgeRow}>
            <CertBadge certified renewalPending body="HMS" compact />
            <p>
              <strong>Renewal pending.</strong> The certificate&apos;s end date has passed and the certifier hasn&apos;t
              posted the renewal yet. HMS renews certificates every January, so this is common early in the year. We
              don&apos;t call these restaurants certified until the renewal shows on the certifier list.
            </p>
          </div>
          <div className={styles.badgeRow}>
            <CertBadge certified rechecking body="HMS" compact />
            <p>
              <strong>Certification being rechecked.</strong> The restaurant dropped off the certifier list or is
              marked closed there. It stays visible with this note while we check, and is removed only after a person
              reviews it.
            </p>
          </div>
          <p>
            <strong>Which meats are covered.</strong> Some certificates cover only some meats, for example chicken
            and beef but not lamb. We list those restaurants and say exactly which meats the certificate covers.
            HFSAA doesn&apos;t publish a meat-by-meat scope, so for HFSAA listings please ask the restaurant if you
            need a specific meat.
          </p>
          <p className={styles.note}>Right now {listed} restaurants are listed.</p>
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
            We compare the site with the certifier lists regularly, and right away when someone reports a problem.
            Most HMS certificates run to December 31 each year, so we recheck every HMS listing in January.
          </p>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>Places we haven&apos;t confirmed</h2>
          <p>
            Known halal places without a confirmed certificate are on the <Link href="/not-listed-yet">not listed
            yet</Link> page. Owners can send a certificate from there.
          </p>
        </section>

        <section className={styles.card}>
          <h2 className={styles.h2}>Free, and never for sale</h2>
          <p>
            Listing a certified restaurant costs nothing. Paid Featured and Premium plans buy visibility, like photos
            and placement, and are marked as sponsored. They never buy a place on the list or keep one there.
          </p>
        </section>

        <section className={`${styles.card} ${styles.cta}`}>
          <h2 className={styles.h2}>Own a certified restaurant?</h2>
          <p>Send us your certificate and we&apos;ll match it to the certifier&apos;s record.</p>
          <div className={styles.actions}>
            <FeedbackButton kind="certificate" className={styles.btn}>Send a certificate</FeedbackButton>
            <a className={styles.btnGhost} href="https://wa.me/16302104365" target="_blank" rel="noopener noreferrer">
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
