import { Analytics } from '@vercel/analytics/next';
import Link from 'next/link';
import Script from 'next/script';
import AnalyticsTracker from '@/components/AnalyticsTracker';
import { FeedbackBand } from '@/components/FeedbackForms';
import './globals.css';

const GA_ID = process.env.NEXT_PUBLIC_GA_ID || 'G-25G1CEZKJP';

export const metadata = {
  metadataBase: new URL('https://www.chicagohalalrestaurants.com'),
  title: 'Chicago Halal Restaurants | Zabihah-certified and halal food in Chicagoland',
  description: 'Find halal restaurants across Chicago and the suburbs. Zabihah badges appear only after we confirm the certificate with the certifier.',
  openGraph: {
    title: 'Chicago Halal Restaurants | Zabihah-certified and halal food in Chicagoland',
    description: 'Find halal restaurants across Chicago and suburbs.',
    url: 'https://www.chicagohalalrestaurants.com',
    siteName: 'Chicago Halal Restaurants',
    images: [{ url: 'https://www.chicagohalalrestaurants.com/og-image.png', width: 1200, height: 630, alt: 'Chicago Halal Restaurants' }],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Chicago Halal Restaurants',
    description: 'Find halal restaurants across Chicago and suburbs.',
    images: ['https://www.chicagohalalrestaurants.com/og-image.png'],
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: '/apple-touch-icon.png',
    shortcut: '/favicon.ico',
  },
}
export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body style={{ margin: 0, padding: 0, fontFamily: 'system-ui, sans-serif', background: '#fafafa' }}>
        {/* Nav */}
        <nav style={{
          background: '#fff',
          borderBottom: '1px solid #e5e7eb',
          padding: '0 1rem',
          position: 'sticky',
          top: 0,
          zIndex: 50,
        }}>
          <div style={{
            maxWidth: '960px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: '56px',
          }}>
            <a href="/" style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              textDecoration: 'none',
              color: '#111',
              fontWeight: '700',
              fontSize: '15px',
            }}>
              <img src="/logo-wordmark.png" alt="Chicago Halal Restaurants" className="nav-logo" width="1351" height="345" />
            </a>
            <div className="nav-links">
              <a href="https://deals.chicagohalalrestaurants.com/?utm_source=chicagohalalrestaurants&utm_medium=nav&utm_campaign=deals" className="nav-btn nav-deals">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
                  <circle cx="7.5" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
                </svg>
                Deals
              </a>
              <Link href="/grade" className="nav-btn nav-report">
                <span className="nav-long">Free Visibility Report</span>
                <span className="nav-short">Free Report</span>
              </Link>
            </div>
          </div>
        </nav>
        {children}
        <FeedbackBand />
        <footer style={{ textAlign: 'center', padding: '1.25rem 1rem 1.5rem', fontSize: '0.85rem', borderTop: '1px solid #e5e7eb', background: '#fff' }}>
          <Link href="/about" style={{ color: '#15803d', fontWeight: 600, textDecoration: 'none' }}>
            About us
          </Link>
          <span style={{ color: '#d1d5db', margin: '0 0.6rem' }}>·</span>
          <Link href="/how-we-verify" style={{ color: '#15803d', fontWeight: 600, textDecoration: 'none' }}>
            How we verify
          </Link>
          <span style={{ color: '#d1d5db', margin: '0 0.6rem' }}>·</span>
          <Link href="/seo" style={{ color: '#15803d', fontWeight: 600, textDecoration: 'none' }}>
            Free Halal SEO Checkup
          </Link>
          <span style={{ color: '#d1d5db', margin: '0 0.6rem' }}>·</span>
          <Link href="/blog" style={{ color: '#15803d', fontWeight: 600, textDecoration: 'none' }}>
            Guides
          </Link>
          <span style={{ color: '#d1d5db', margin: '0 0.6rem' }}>·</span>
          <Link href="/ramadan" style={{ color: '#15803d', fontWeight: 600, textDecoration: 'none' }}>
            Ramadan guide
          </Link>
          <span style={{ color: '#d1d5db', margin: '0 0.6rem' }}>·</span>
          <Link href="/advertise" style={{ color: '#15803d', fontWeight: 600, textDecoration: 'none' }}>
            For restaurant owners: claim or fix your listing →
          </Link>
        </footer>
        <Analytics />
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
        <Script id="ga4-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
        </Script>
        <AnalyticsTracker />
      </body>
    </html>
  )
}
