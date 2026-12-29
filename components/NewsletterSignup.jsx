'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './NewsletterSignup.module.css'

// beehiiv "Chicago Halal Deals" subscribe form (inline embed).
const FORM_ID = 'dc7bda56-e562-4fdd-865a-29209a0faac4'
const LOADER = 'https://subscribe-forms.beehiiv.com/v3/loader.js'
const FALLBACK_URL = 'https://chicago-halals-newsletter.beehiiv.com'
// How long to wait for the beehiiv form before we keep showing the fallback link.
const WAIT_MS = 8000

// Signup box for the weekly deals email. The fallback link is in the server HTML,
// so the box still works when JavaScript or the beehiiv script is blocked.
export default function NewsletterSignup({ source = 'site', compact = false }) {
  const hostRef = useRef(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    let done = false

    const watcher = new MutationObserver(() => {
      if (host.querySelector('iframe')) {
        done = true
        setLoaded(true)
        watcher.disconnect()
      }
    })
    watcher.observe(host, { childList: true, subtree: true })

    try {
      const s = document.createElement('script')
      s.async = true
      s.src = LOADER
      s.setAttribute('data-beehiiv-form', FORM_ID)
      // Blocked or failed script: leave the fallback link in place.
      s.onerror = () => watcher.disconnect()
      host.appendChild(s)
    } catch {
      watcher.disconnect()
    }

    const timer = setTimeout(() => {
      if (!done) watcher.disconnect()
    }, WAIT_MS)

    return () => {
      clearTimeout(timer)
      watcher.disconnect()
      host.replaceChildren()
    }
  }, [])

  const fallback = `${FALLBACK_URL}/?utm_source=chicagohalalrestaurants&utm_medium=${encodeURIComponent(source)}&utm_campaign=halal_deals_weekly`

  return (
    <section
      id="signup"
      className={`${styles.box} ${compact ? styles.compact : ''}`}
      aria-labelledby={`signup-title-${source}`}
    >
      <span className={styles.tag}>Free · every Thursday</span>
      <h2 id={`signup-title-${source}`} className={styles.title}>
        Get this week's halal deals every Thursday, free
      </h2>
      <p className={styles.sub}>
        Deals from HMS and HFSAA certified restaurants in Chicagoland. Two-minute read. No spam.
      </p>

      <div ref={hostRef} className={`${styles.form} ${loaded ? styles.formReady : ''}`} />

      {!loaded && (
        <a className={styles.fallback} href={fallback} target="_blank" rel="noopener">
          Sign up for the free Thursday email →
        </a>
      )}

      <small className={styles.note}>
        Only Zabihah-certified (HMS or HFSAA) restaurants. Unsubscribe in one click. Sponsored items are
        always marked Sponsored.
      </small>
    </section>
  )
}
