import Link from 'next/link'
import { notFound } from 'next/navigation'
import allRestaurants from '@/app/data/restaurants.json'
import CertBadge from '@/components/CertBadge'
import { FeedbackButton } from '@/components/FeedbackForms'
import { CERT_BODIES, formatCheckedDate, formatMeats, listingState, todayInChicago } from '@/lib/restaurants'
import { badgeEmbedHtml, verifyIndex, verifyUrl } from '@/lib/verify'
import styles from '../../how-we-verify/verify.module.css'

// Rebuilt daily so a lapsed date shows "being rechecked" without a deploy.
// A restaurant that leaves the list gets a 404 here, so an old sticker or
// website badge stops vouching for it.
export const revalidate = 86400
export const dynamicParams = false

export async function generateStaticParams() {
  return [...verifyIndex(allRestaurants).keys()].map((slug) => ({ slug }))
}

export async function generateMetadata({ params }) {
  const { slug } = await params
  const r = verifyIndex(allRestaurants).get(slug)
  if (!r) return {}
  return {
    title: `${r.name}: Zabihah certificate check | Chicago Halal Restaurants`,
    description: `Live check of ${r.name}'s ${r.certBody} Zabihah certificate, matched to the certifier's record by Chicago Halal Restaurants.`,
    alternates: { canonical: verifyUrl(slug) },
  }
}

export default async function VerifyPage({ params }) {
  const { slug } = await params
  const r = verifyIndex(allRestaurants).get(slug)
  if (!r) notFound()

  const today = todayInChicago()
  const state = listingState(r, today)
  const rechecking = state === 'rechecking'
  const body = CERT_BODIES.find((c) => c.name === r.certBody)
  const meats = formatMeats(r.certMeats)
  const validThrough = formatCheckedDate(r.certValidThrough)
  const checked = formatCheckedDate(r.certCheckedAt)
  const embed = badgeEmbedHtml(slug, r.name)

  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <h1 className={styles.h1}>{r.name}</h1>
          <p className={styles.lead}>{r.address}</p>
          <div className={styles.badgeRow}>
            <CertBadge r={r} rechecking={rechecking} />
          </div>
        </div>
      </header>

      <div className={styles.body}>
        <section className={styles.card}>
          <h2 className={styles.h2}>{rechecking ? 'Certificate being rechecked' : 'Certificate checked'}</h2>
          {rechecking ? (
            <p>
              The valid-through date on the {r.certBody} record has passed, and we are checking it again. Ask the
              restaurant before ordering. This page updates as soon as we match a new date.
            </p>
          ) : (
            <p>
              We matched this restaurant to the {body ? body.full : r.certBody} ({r.certBody}) record. Paying us
              never gets a restaurant listed or keeps it listed.
            </p>
          )}
          <ul className={styles.certList}>
            <li><strong>Certifier</strong> <span>{body ? `${body.full} (${r.certBody})` : r.certBody}</span></li>
            {r.certNumber && <li><strong>Certificate</strong> <span>{r.certNumber}</span></li>}
            {validThrough && <li><strong>Valid through</strong> <span>{validThrough}</span></li>}
            <li>
              <strong>Meats covered</strong>{' '}
              <span>{meats || `${r.certBody} does not publish a meat-by-meat scope`}</span>
            </li>
            {checked && <li><strong>Last checked by us</strong> <span>{checked}</span></li>}
            {r.certEvidenceUrl && (
              <li>
                <strong>Certifier record</strong>{' '}
                <span><a href={r.certEvidenceUrl} target="_blank" rel="noopener noreferrer">Open the {r.certBody} page</a></span>
              </li>
            )}
          </ul>
          <p className={styles.small}>
            See <Link href="/how-we-verify">how we verify</Link>. Something wrong?{' '}
            <FeedbackButton kind="report" restaurant={r.name} className={styles.linkButton}>Tell us</FeedbackButton>.
          </p>
        </section>

        <section className={`${styles.card} ${styles.cta}`}>
          <h2 className={styles.h2}>Own {r.name}?</h2>
          <p>
            Add this free badge to your website. It links here and always shows your current status, so diners can
            check it themselves. It costs nothing and is not tied to any paid plan.
          </p>
          <p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/verify/${slug}/badge.svg`} alt={`${r.name} certificate badge`} width="260" height="84" />
          </p>
          <label className={styles.small} htmlFor="badge-code">Copy this code into your website:</label>
          <textarea
            id="badge-code"
            readOnly
            value={embed}
            rows={4}
            style={{ width: '100%', fontFamily: 'monospace', fontSize: '0.8rem', marginTop: '0.4rem' }}
          />
          <p className={styles.small}>
            Want the window sticker too, or need to send a new certificate? See the <Link href="/badge-kit">owner badge kit</Link>.
          </p>
        </section>
      </div>
    </main>
  )
}
