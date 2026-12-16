'use client';

import { useMemo, useRef, useState, Fragment } from 'react';
import styles from './RestaurantDirectory.module.css';
import { CONTACT_EMAIL, PRICE_FEATURED, PRICE_PREMIUM, claimHref, mailtoContact } from '@/lib/siteConfig';
import { trackEvent } from '@/components/AnalyticsTracker';
import { CERT_BODIES, isCertified } from '@/lib/restaurants';
import CertBadge from '@/components/CertBadge';
import { openFeedbackForm } from '@/components/FeedbackForms';

/**
 * RestaurantDirectory — chicagohalalrestaurants.com one-pager
 *
 * Data contract (app/data/restaurants.json — plain array):
 *   name, address, neighborhood (slug), zip, cuisine (slug),
 *   rating, certified_halal (bool), family_friendly, delivery_available
 *   Optional future fields: tier ("free"|"featured"|"premium"), slug
 *
 * NOTE ON DUPLICATE NAMES: chains (The Halal Guys, Pita Inn, ...) appear
 * at multiple addresses, so name-derived slugs collide. React keys here
 * use slug+index (safe). BEFORE building /restaurantname Premium pages,
 * duplicate slugs must be made unique in the data (e.g. append location:
 * "the-halal-guys-loop", "the-halal-guys-skokie").
 *
 * STYLING: migrated from styled-jsx to RestaurantDirectory.module.css
 * (CSS Module) so styles are extracted into a render-blocking stylesheet
 * in the document head — this prevents the flash of unstyled content
 * that dynamic styled-jsx produced on every load.
 */

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function prettify(slug) {
  if (!slug) return '';
  return slug
    .split('-')
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

function slugify(str) {
  return (str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function normalize(r, i) {
  return {
    id: `${slugify(r.name)}-${i}`, // unique even for chains
    name: r.name ?? 'Unnamed Restaurant',
    cuisine: prettify(r.cuisine ?? 'halal'),
    cuisineRaw: r.cuisine ?? 'halal',
    neighborhood: prettify(r.neighborhood ?? ''),
    nameAlt: r.nameAlt ?? '',
    certified: isCertified(r),
    certBody: r.certBody ?? '',
    certCheckedAt: r.certCheckedAt ?? '',
    address: r.address ?? '',
    rating: typeof r.rating === 'number' ? r.rating : null,
    tier: r.tier ?? 'free',
    slug: r.slug ?? slugify(r.name),
  };
}

function initialOf(name) {
  const c = (name || '').trim()[0]?.toUpperCase() ?? '#';
  return /[A-Z]/.test(c) ? c : '#';
}

function mapsUrl(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export default function RestaurantDirectory({ restaurants = [] }) {
  const [query, setQuery] = useState('');
  const [cuisineFilter, setCuisineFilter] = useState('All');
  const [certOnly, setCertOnly] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const mainRef = useRef(null);

  const data = useMemo(() => restaurants.map(normalize), [restaurants]);
  const certifiedCount = useMemo(() => data.filter((r) => r.certified).length, [data]);
  const areaCount = useMemo(() => new Set(data.map((r) => r.neighborhood).filter(Boolean)).size, [data]);
  const certNames = CERT_BODIES.map((c) => c.name).join(', ').replace(/, ([^,]*)$/, ' or $1');

  const cuisines = useMemo(() => {
    const map = new Map();
    for (const r of data) {
      map.set(r.cuisineRaw, { label: r.cuisine, count: (map.get(r.cuisineRaw)?.count ?? 0) + 1 });
    }
    return Array.from(map, ([value, { label, count }]) => ({ value, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data
      .filter((r) => !certOnly || r.certified)
      .filter((r) => cuisineFilter === 'All' || r.cuisineRaw === cuisineFilter)
      .filter((r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.nameAlt.includes(query.trim()) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.neighborhood.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, query, cuisineFilter, certOnly]);

  const clearAll = () => { setQuery(''); setCuisineFilter('All'); setCertOnly(false); };

  const grouped = useMemo(() => {
    const map = new Map();
    for (const r of filtered) {
      const letter = initialOf(r.name);
      if (!map.has(letter)) map.set(letter, []);
      map.get(letter).push(r);
    }
    return map;
  }, [filtered]);

  const activeLetters = useMemo(() => new Set(grouped.keys()), [grouped]);
  const orderedLetters = [
    ...LETTERS.filter((l) => activeLetters.has(l)),
    ...(activeLetters.has('#') ? ['#'] : []),
  ];

  const jumpTo = (letter) => {
    const el = document.getElementById(`letter-${letter}`);
    if (el) el.scrollIntoView({ block: 'start' });
  };

  return (
    <div className={styles.chd}>
      {/* ============ HERO ============ */}
      <header className={styles.hero}>
        <div className={styles.heroLattice} aria-hidden="true" />
        <div className={styles.heroInner}>
          <h1 className={styles.heroTitle}>
            Halal food in Chicagoland, <em>checked before it&apos;s listed.</em>
          </h1>
          <p className={styles.heroSub}>
            {`${data.length} restaurants across ${areaCount} areas. `}Every Zabihah badge is confirmed against the
            certifier&apos;s own records. Verification is free, and it is never for sale.
          </p>
          <p className={styles.heroDisclaimer}>
            Listings without the Zabihah badge are not yet verified. Please confirm with the restaurant before ordering.
          </p>

          <div className={styles.searchRow}>
          <div className={styles.searchwrap} role="search">
            <svg className={styles.searchIcon} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
              <line x1="15.5" y1="15.5" x2="21" y2="21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              placeholder="Search a restaurant, cuisine or area…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search restaurants by name, cuisine or area"
            />
            {query && (
              <button className={styles.searchClear} onClick={() => setQuery('')} aria-label="Clear search">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              </button>
            )}
          </div>
          <button
            type="button"
            className={`${styles.certToggle} ${certOnly ? styles.certToggleOn : ''}`}
            aria-pressed={certOnly}
            onClick={() => setCertOnly(!certOnly)}
          >
            <span className={styles.certToggleBox} aria-hidden="true">
              {certOnly && (
                <svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              )}
            </span>
            Zabihah certified only
            <span className={styles.certToggleCount}>{certifiedCount} certified</span>
          </button>
          </div>

          <button
            type="button"
            className={styles.addRestaurantLink}
            onClick={() => openFeedbackForm('suggest')}
          >
            Don&apos;t see your favorite restaurant? <strong>Suggest a restaurant →</strong>
          </button>

          <div className={styles.chips} role="group" aria-label="Filter by cuisine">
            <button
              className={`${styles.chip} ${cuisineFilter === 'All' ? styles.chipOn : ''}`}
              onClick={() => setCuisineFilter('All')}
            >
              All <span className={styles.chipCount}>{data.length}</span>
            </button>
            {cuisines.map((c) => (
              <button
                key={c.value}
                className={`${styles.chip} ${cuisineFilter === c.value ? styles.chipOn : ''}`}
                onClick={() => setCuisineFilter(cuisineFilter === c.value ? 'All' : c.value)}
              >
                {c.label} <span className={styles.chipCount}>{c.count}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* ============ BADGE KEY ============ */}
      <section className={styles.badgeKey} aria-label="What the badges mean">
        <div className={styles.badgeKeyInner}>
          <div className={styles.badgeKeyItem}>
            <CertBadge certified body="HFSAA" compact />
            <p>We confirmed this restaurant&apos;s Zabihah certificate with {certNames} and recorded the date.</p>
          </div>
          <div className={styles.badgeKeyItem}>
            <CertBadge certified={false} compact />
            <p>Listed as halal, but we haven&apos;t seen a certificate yet. Ask the restaurant before ordering.</p>
          </div>
          <a className={styles.badgeKeyLink} href="/how-we-verify">How we verify →</a>
        </div>
      </section>

      {/* ============ A–Z INDEX RAIL ============ */}
      <nav className={styles.azbar} aria-label="Jump to letter">
        <div className={styles.azbarInner}>
          {[...LETTERS, ...(activeLetters.has('#') ? ['#'] : [])].map((l) => (
            <button
              key={l}
              className={styles.az}
              disabled={!activeLetters.has(l)}
              onClick={() => jumpTo(l)}
              aria-label={`Jump to ${l}`}
            >
              {l}
            </button>
          ))}
          <span className={styles.azCount}>{filtered.length} shown</span>
        </div>
      </nav>

      {/* ============ DIRECTORY ============ */}
      <main className={styles.ledger} ref={mainRef}>
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>
              {certOnly && certifiedCount === 0
                ? 'No restaurants are Zabihah-verified on our list yet.'
                : query
                  ? `No restaurants match “${query}”.`
                  : 'No restaurants match these filters.'}
            </p>
            <p className={styles.emptyHint}>
              {certOnly && certifiedCount === 0
                ? "We're confirming certificates with the certifiers now. Own a certified restaurant? Send us your certificate, it's free."
                : "Try a shorter name, clear the filters, or tell us about a place we're missing."}
            </p>
            <div className={styles.emptyActions}>
              <button className={styles.emptyReset} onClick={clearAll}>
                Clear filters
              </button>
              <button className={`${styles.emptyReset} ${styles.emptyGhost}`} onClick={() => openFeedbackForm('suggest', query)}>
                Suggest a restaurant
              </button>
            </div>
          </div>
        ) : (
          orderedLetters.map((letter) => (
            <Fragment key={letter}>
              <section id={`letter-${letter}`} className={styles.letterSection}>
                <div className={styles.letterHead}>
                  <span className={styles.letterGlyph}>{letter}</span>
                  <span className={styles.letterRule} aria-hidden="true" />
                  <span className={styles.letterN}>{grouped.get(letter).length}</span>
                </div>
                <div className={styles.grid}>
                  {grouped.get(letter).map((r) => (
                    <Card
                      key={r.id}
                      r={r}
                      open={expanded === r.id}
                      onToggle={() => {
                        if (expanded !== r.id) {
                          trackEvent('listing_open', {
                            restaurant_name: r.name,
                            cuisine: r.cuisine,
                            neighborhood: r.neighborhood,
                          });
                        }
                        setExpanded(expanded === r.id ? null : r.id);
                      }}
                    />
                  ))}
                </div>
              </section>
              {letter === 'M' && (
                <div className={styles.ownerInlineCta}>
                  Own one of these restaurants? Get Featured placement - WhatsApp{' '}
                  <a href="https://wa.me/16302104365" target="_blank" rel="noopener noreferrer">
                    (630) 210-4365
                  </a>
                </div>
              )}
            </Fragment>
          ))
        )}
      </main>

      {/* ============ FOOTER ============ */}
      <footer className={styles.foot}>
        <div className={styles.footCard}>
          <p className={styles.footEyebrow}>For restaurant owners</p>
          <h2 className={styles.footTitle}>Your restaurant belongs on this page.</h2>
          <p className={styles.footCopy}>
            Listing is free for every halal restaurant in Chicagoland, and so is Zabihah verification.
            Send us your certificate and we&apos;ll confirm it with the certifier. Pay only to stand out.
          </p>
          <p className={styles.footTiers}>Featured {PRICE_FEATURED} and Premium {PRICE_PREMIUM} available. Accepted certifiers: {CERT_BODIES.map((c) => c.name).join(', ')}.</p>
          <div className={styles.footActions}>
            <a className={styles.footBtn} href="https://wa.me/16302104365" target="_blank" rel="noopener noreferrer">
              WhatsApp us · (630) 210-4365
            </a>
            <a className={`${styles.footBtn} ${styles.footBtnGhost}`} href={mailtoContact()}>
              {CONTACT_EMAIL}
            </a>
          </div>
          <a className={styles.footPricingLink} href="/advertise">
            See Featured &amp; Premium pricing →
          </a>
        </div>
        <p className={styles.footLegal}>
          © {new Date().getFullYear()} ChicagoHalalRestaurants.com · While we make our best efforts to
          list only Halal restaurants on our site, the zabihah halal status should also be verified
          directly with each restaurant.
        </p>
      </footer>
    </div>
  );
}

function Card({ r, open, onToggle }) {
  const isPremium = r.tier === 'premium';
  const isFeatured = r.tier === 'featured';

  return (
    <article data-restaurant={r.name} className={`${styles.card} ${isFeatured ? styles.cardFeatured : ''} ${isPremium ? styles.cardPremium : ''}`}>
      <button className={styles.face} onClick={onToggle} aria-expanded={open}>
        <span className={styles.row}>
          <span className={styles.name}>
            {r.name}
            {r.nameAlt && <span className={styles.nameAlt} lang="ar" dir="rtl">{r.nameAlt}</span>}
          </span>
          {r.rating != null && (
            <span className={styles.rating} aria-label={`Rated ${r.rating} out of 5`}>
              <svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true">
                <path
                  d="M10 1.5l2.47 5.3 5.53.7-4.1 3.9 1.1 5.6L10 14.2 5 17l1.1-5.6L2 7.5l5.53-.7z"
                  fill="currentColor"
                />
              </svg>
              {r.rating.toFixed(1)}
            </span>
          )}
        </span>
        <span className={styles.meta}>
          {r.cuisine}
          {r.neighborhood ? ` · ${r.neighborhood}` : ''}
        </span>
        <span className={styles.badges}>
          <CertBadge certified={r.certified} body={r.certBody} checkedAt={r.certCheckedAt} />
          {isPremium && <span className={`${styles.badge} ${styles.badgePrem}`}>★ Premium</span>}
          {isFeatured && !isPremium && <span className={`${styles.badge} ${styles.badgeFeat}`}>Featured</span>}
        </span>
      </button>

      {open && (
        <div className={styles.detail}>
          <p className={styles.addr}>{r.address}</p>
          <div className={styles.detailActions}>
            <a href={mapsUrl(r.address)} target="_blank" rel="noopener noreferrer" className={styles.dir}>
              Directions →
            </a>
            {isPremium && (
              <a href={`/${r.slug}`} className={styles.full} data-track="restaurant_page_click">
                View full page →
              </a>
            )}
          </div>
        </div>
      )}

      <a
        href={claimHref(r.name)}
        className={styles.claimLink}
        onClick={(e) => e.stopPropagation()}
      >
        Own this place? Claim or fix it
      </a>
    </article>
  );
}
