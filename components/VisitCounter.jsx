'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

// Subtle homepage visit counter (bottom left of the footer, homepage only). Counts one visit per tab
// session; reloads only read the total. Hides itself if the count can't load.
export default function VisitCounter() {
  const [total, setTotal] = useState(null)
  const isHome = usePathname() === '/'

  useEffect(() => {
    if (!isHome) return
    let counted = false
    try { counted = sessionStorage.getItem('chr_visit_counted') === '1' } catch {}
    const isBot = typeof navigator !== 'undefined' && navigator.webdriver
    const method = counted || isBot ? 'GET' : 'POST'
    fetch('/api/visits', { method, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.ok) return
        if (method === 'POST') {
          try { sessionStorage.setItem('chr_visit_counted', '1') } catch {}
        }
        setTotal(d.total)
      })
      .catch(() => {})
  }, [isHome])

  if (!isHome || total === null) return null
  return (
    <p className="visit-counter" aria-label={`${total.toLocaleString('en-US')} ${total === 1 ? 'visit' : 'visits'}`}>
      {total.toLocaleString('en-US')} {total === 1 ? 'visit' : 'visits'}
    </p>
  )
}
