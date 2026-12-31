'use client';

import { useMemo, useRef, useState, Fragment } from 'react';
import Link from 'next/link';
import styles from './RestaurantDirectory.module.css';
import { CONTACT_EMAIL, PRICE_FEATURED, PRICE_PREMIUM, claimHref, mailtoContact } from '@/lib/siteConfig';
import { trackEvent } from '@/components/AnalyticsTracker';
import { CERT_BODIES, formatCheckedDate, formatMeats, isCertified } from '@/lib/restaurants';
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
    town: r.town ?? prettify(r.neighborhood ?? ''),
    nameAlt: r.nameAlt ?? '',
    certified: isCertified(r),
    // Worked out on the server (app/page.js) so the date check matches the build.
    rechecking: r.listingState === 'rechecking',
    renewalPending: r.listingState === 'renewal_pending',
    certBody: r.certBody ?? '',
    certNumber: r.certNumber ?? '',
    certValidThrough: r.certValidThrough ?? '',
    certMeats: Array.isArray(r.certMeats) ? r.certMeats : null,
    certEvidenceUrl: r.certEvidenceUrl ?? '',
    certCheckedAt: r.certCheckedAt ?? '',
    alsoCertifiedBy: Array.isArray(r.alsoCertifiedBy) ? r.alsoCertifiedBy : [],
    address: r.address ?? '',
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
  const [certFilter, setCertFilter] = useState('All');
  const [expanded, setExpanded] = useState(null);
  const mainRef = useRef(null);

  const data = useMemo(() => restaurants.map(normalize), [restaurants]);
  const notCurrent = useMemo(() => data.filter((r) => r.rechecking || r.renewalPending).length, [data]);
  const areaCount = useMemo(() => new Set(data.map((r) => r.town).filter(Boolean)).size, [data]);
  const certNames = CERT_BODIES.map((c) => c.name).join(', ').replace(/, ([^,]*)$/, ' or $1');
  const bodyCounts = useMemo(() => {
    const counts = {};
    for (const c of CERT_BODIES) {
      counts[c.name] = data.filter(
        (r) => r.certBody === c.name || r.alsoCertifiedBy.some((a) => a.certBody === c.name),
      ).length;
    }
    return counts;
  }, [data]);

  const cuisines = useMemo(() => {
    const map = new Map();
    for (const r of data) {
      map.set(r.cuisineRaw, { label: r.cuisine, count: (map.get(r.cuisineRaw)?.count ?? 0) + 1 });
    }
    return Array.from(map, ([value, { label, count }]) => ({ value, label, count }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [data]);

  // Plain links to every area and cuisine page, so visitors and crawlers can
  // reach them from the homepage.
  const areaPages = useMemo(() => {
    const map = new Map(restaurants.map((r) => [r.neighborhood, prettify(r.neighborhood)]));
    return Array.from(map, ([slug, label]) => ({ slug, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [restaurants]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data
      .filter((r) =>
        certFilter === 'All' ||
        r.certBody === certFilter ||
        r.alsoCertifiedBy.some((a) => a.certBody === certFilter))
      .filter((r) => cuisineFilter === 'All' || r.cuisineRaw === cuisineFilter)
      .filter((r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.nameAlt.includes(query.trim()) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.town.toLowerCase().includes(q) ||
        r.neighborhood.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, query, cuisineFilter, certFilter]);

  const clearAll = () => { setQuery(''); setCuisineFilter('All'); setCertFilter('All'); };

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
            Zabihah halal in Chicagoland, <em>checked before it&apos;s listed.</em>
          </h1>
          <p className={styles.heroSub}>
            {`${data.length} restaurants across ${areaCount} towns and neighborhoods, checked against the ${certNames} Zabihah lists. `}Every listing
            shows the date we checked{notCurrent > 0 ? `, and ${notCurrent} ${notCurrent === 1 ? 'is' : 'are'} marked while we recheck a certificate` : ''}. Listing is free, and it is never for sale.
          </p>
          <p className={styles.heroDisclaimer}>
            We list only restaurants certified by {certNames}, which both require hand-slaughtered meat.{' '}
            <a href="/not-listed-yet">Looking for a place that isn&apos;t here?</a>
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
          {CERT_BODIES.map((c) => {
            const on = certFilter === c.name;
            return (
              <button
                key={c.name}
                type="button"
                className={`${styles.certToggle} ${on ? styles.certToggleOn : ''}`}
                aria-pressed={on}
                onClick={() => setCertFilter(on ? 'All' : c.name)}
              >
                <span className={styles.certToggleBox} aria-hidden="true">
                  {on && (
                    <svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  )}
                </span>
                {c.name} only
                <span className={styles.certToggleCount}>{bodyCounts[c.name]}</span>
              </button>
            );
          })}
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
            <CertBadge certified body="HMS" compact />
            <p>We matched this restaurant to the certifier&apos;s own list and recorded the date. Open a listing to see which meats the certificate covers.</p>
          </div>
          <div className={styles.badgeKeyItem}>
            <CertBadge certified renewalPending body="HMS" compact />
            <p>The certificate&apos;s end date has passed and HMS hasn&apos;t posted the renewal yet. We&apos;re rechecking. Ask the restaurant before ordering.</p>
          </div>
          <div className={styles.badgeKeyItem}>
            <CertBadge certified rechecking body="HMS" compact />
            <p>The restaurant dropped off the certifier list or is marked closed there, and we&apos;re checking it again. Ask the restaurant before ordering.</p>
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
              {query
                ? `No certified restaurants match “${query}”.`
                : 'No certified restaurants match these filters.'}
            </p>
            <p className={styles.emptyHint}>
              Try a shorter name or clear the filters. A place we haven&apos;t confirmed yet may be on the{' '}
              <a href="/not-listed-yet">not listed yet</a> page.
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

      {/* ============ BROWSE LINKS ============ */}
      <nav className={styles.browse} aria-label="Browse by area and cuisine">
        <h2 className={styles.browseTitle}>Browse by area</h2>
        <ul className={styles.browseList}>
          {areaPages.map((a) => (
            <li key={a.slug}><a href={`/neighborhood/${a.slug}`}>Halal in {a.label}</a></li>
          ))}
        </ul>
        <h2 className={styles.browseTitle}>Browse by cuisine</h2>
        <ul className={styles.browseList}>
          {cuisines.map((c) => (
            <li key={c.value}><a href={`/${c.value}/chicago`}>Halal {c.label}</a></li>
          ))}
        </ul>
      </nav>

      {/* ============ FOOTER ============ */}
      <footer className={styles.foot}>
        <div className={styles.footCard}>
          <p className={styles.footEyebrow}>For restaurant owners</p>
          <h2 className={styles.footTitle}>Your restaurant belongs on this page.</h2>
          <p className={styles.footCopy}>
            Listing is free for every restaurant certified by {certNames}. Send us your certificate and
            we&apos;ll match it to the certifier&apos;s record. Paying buys visibility, never a place on the list.
          </p>
          <p className={styles.footTiers}>Featured {PRICE_FEATURED} and Premium {PRICE_PREMIUM} available. Accepted certifiers: {CERT_BODIES.map((c) => c.name).join(', ')}.</p>
          <div className={styles.footActions}>
            <Link className={styles.footBtn} href="/claim">
              List or claim your restaurant free
            </Link>
            <a className={`${styles.footBtn} ${styles.footBtnGhost}`} href="https://wa.me/16302104365" target="_blank" rel="noopener noreferrer">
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
          © {new Date().getFullYear()} ChicagoHalalRestaurants.com · Each listing was matched to the
          certifier&apos;s record on the date shown. Certificates can change between our checks, so please
          confirm with the restaurant or the certifier if you&apos;re unsure.
        </p>
      </footer>
    </div>
  );
}

function scopeLine(r) {
  const meats = formatMeats(r.certMeats);
  if (meats) return `${r.certBody} certifies: ${meats}`;
  return `${r.certBody} does not publish which meats its certificate covers. Ask the restaurant if you need a specific meat.`;
}

function Card({ r, open, onToggle }) {
  const isPremium = r.tier === 'premium';
  const isFeatured = r.tier === 'featured';
  const validThrough = formatCheckedDate(r.certValidThrough);
  const checked = formatCheckedDate(r.certCheckedAt);

  return (
    <article data-restaurant={r.name} className={`${styles.card} ${isFeatured ? styles.cardFeatured : ''} ${isPremium ? styles.cardPremium : ''}`}>
      <button className={styles.face} onClick={onToggle} aria-expanded={open}>
        <span className={styles.row}>
          <span className={styles.name}>
            {r.name}
            {r.nameAlt && <span className={styles.nameAlt} lang="ar" dir="rtl">{r.nameAlt}</span>}
          </span>
        </span>
        <span className={styles.meta}>
          {r.cuisine}
          {r.town ? ` · ${r.town}` : ''}
        </span>
        <span className={styles.badges}>
          <CertBadge certified={r.certified} rechecking={r.rechecking} renewalPending={r.renewalPending} body={r.certBody} checkedAt={r.certCheckedAt} validThrough={r.certValidThrough} />
          {isPremium && <span className={`${styles.badge} ${styles.badgePrem}`}>Sponsored · Premium</span>}
          {isFeatured && !isPremium && <span className={`${styles.badge} ${styles.badgeFeat}`}>Sponsored · Featured</span>}
        </span>
      </button>

      {/* Always in the HTML, so crawlers can read the address and certificate. */}
      <div className={styles.detail} hidden={!open}>
        <p className={styles.addr}>{r.address}</p>
        <p className={styles.addr}>{scopeLine(r)}</p>
        <p className={styles.addr}>
          {r.certNumber ? `${r.certNumber}. ` : ''}
          {validThrough ? `Valid through ${validThrough}. ` : ''}
          {checked ? `Checked on the ${r.certBody} list ${checked}.` : ''}
        </p>
        {r.alsoCertifiedBy.map((a) => (
          <p key={a.certBody} className={styles.addr}>
            Also certified by {a.certBody}
            {a.certNumber ? ` (${a.certNumber}` : ''}
            {a.certNumber && a.certValidThrough ? `, valid through ${formatCheckedDate(a.certValidThrough)})` : a.certNumber ? ')' : ''}
            {formatMeats(a.certMeats) ? `: ${formatMeats(a.certMeats)}` : ''}.
          </p>
        ))}
        {r.renewalPending && (
          <p className={styles.addr}>
            This {r.certBody} certificate ended {validThrough}. {r.certBody} hasn&apos;t posted the renewal yet, so we&apos;re
            rechecking. Ask the restaurant before ordering.
          </p>
        )}
        {r.rechecking && (
          <p className={styles.addr}>
            This restaurant is no longer shown as certified on the {r.certBody} list. We&apos;re checking it with {r.certBody} again.
          </p>
        )}
        <div className={styles.detailActions}>
          <a href={mapsUrl(r.address)} target="_blank" rel="noopener noreferrer" className={styles.dir}>
            Directions →
          </a>
          {r.certEvidenceUrl && (
            <a href={r.certEvidenceUrl} target="_blank" rel="noopener noreferrer" className={styles.dir}>
              See the {r.certBody} record →
            </a>
          )}
          {isPremium && (
            <a href={`/${r.slug}`} className={styles.full} data-track="restaurant_page_click">
              View full page →
            </a>
          )}
        </div>
      </div>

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
