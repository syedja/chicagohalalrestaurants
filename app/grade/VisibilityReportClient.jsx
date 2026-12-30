'use client';

import { useState, useEffect, useRef } from 'react';
import styles from './report.module.css';
import { PRICE_FEATURED, PRICE_PREMIUM, claimHref, splitPrice, mailtoContact } from '@/lib/siteConfig';

const WHATSAPP = 'https://wa.me/16302104365';
function track(name, params) {
  if (typeof window !== 'undefined' && window.gtag) window.gtag('event', name, params);
}

const WEIGHTS = {
  listed: 30,
  verified: 25,
  phone: 15,
  hours: 15,
  photo: 10,
  description: 5,
};

// "Listed" only means shown publicly on the site. Counts come from the API.
function listedCopy(count, state) {
  return {
    pass: state === 'rechecking'
      ? 'Listed on the site, with the certification being rechecked'
      : state === 'renewal_pending'
      ? 'Listed on the site, with the certificate renewal pending'
      : `Listed among our ${count != null ? `${count} ` : ''}Chicago halal restaurants checked against HMS and HFSAA`,
    fail: 'Not listed yet. We list only restaurants with a current HMS or HFSAA certificate',
  };
}

const CHECK_COPY = {
  verified: {
    pass: 'Zabihah certificate confirmed with the certifier',
    warn: 'Zabihah certificate not confirmed yet. Send us your HMS or HFSAA certificate, it is free',
  },
  phone: {
    pass: 'Phone number listed',
    fail: "No phone number — customers can't call to order or ask questions",
  },
  hours: {
    pass: 'Hours of operation listed',
    fail: "Hours missing — you may lose customers who don't know when you're open",
  },
  photo: {
    pass: 'Photo uploaded — listings with photos get more clicks',
    fail: 'No photo — Premium listing includes a featured photo',
  },
  description: {
    pass: 'Custom description live — helps customers learn what makes you special',
    fail: "No description — customers can't learn what makes your restaurant special",
  },
};

function ScoreRing({ score }) {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 75 ? '#15803d' : score >= 50 ? '#b45309' : '#b91c1c';
  const label = score >= 75 ? 'Strong listing' : score >= 50 ? 'Needs work' : 'Weak listing';
  return (
    <div className={styles.ringWrap}>
      <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="48" cy="48" r={r} fill="none" stroke="#f3f4f6" strokeWidth="7" />
        <circle
          cx="48" cy="48" r={r} fill="none"
          stroke={color} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={`${dash.toFixed(1)} ${circ.toFixed(1)}`}
          style={{ transform: 'rotate(-90deg)', transformOrigin: '48px 48px', transition: 'stroke-dasharray 0.6s ease' }}
        />
      </svg>
      <div>
        <p className={styles.scoreLabel}>Listing score</p>
        <p className={styles.scoreNum} style={{ color }}>{score}<span className={styles.scoreOf}>/100</span></p>
        <p className={styles.scoreSub}>{label}</p>
      </div>
    </div>
  );
}

function CheckItem({ type, passes, isWarn, copyOverride }) {
  const copy = copyOverride || CHECK_COPY[type];
  const text = passes ? copy.pass : (isWarn ? copy.warn : copy.fail);
  const cls = passes ? styles.checkPass : isWarn ? styles.checkWarn : styles.checkFail;
  const icon = passes ? '✓' : isWarn ? '!' : '✕';
  return (
    <li className={`${styles.checkItem} ${cls}`}>
      <span className={styles.checkIcon}>{icon}</span>
      <span className={styles.checkText}>{text}</span>
      {!passes && <span className={styles.pointsBadge}>+{WEIGHTS[type]} pts</span>}
    </li>
  );
}

// AI visibility: monthly batch of real AI answers (see scripts/ai-visibility.mjs)
function AiPanel({ ai, name }) {
  const color = ai.score >= 65 ? '#15803d' : ai.score >= 35 ? '#b45309' : '#b91c1c';
  const date = ai.generatedAt
    ? new Date(`${ai.generatedAt}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '';
  return (
    <section className={styles.aiPanel} aria-label="AI visibility">
      <p className={styles.aiEyebrow}>AI visibility · does AI recommend you?</p>
      <div className={styles.aiTop}>
        <div className={styles.aiScore} style={{ borderColor: color }}>
          <span style={{ color }}>{ai.score}</span>
          <small>/100</small>
          <em style={{ background: color }}>Grade {ai.grade.letter} · {ai.grade.label}</em>
        </div>
        <p className={styles.aiLead}>
          We asked an AI assistant <b>{ai.asked}</b> questions halal diners ask about your area and cuisine.
          It named <b>{name}</b> in <b>{ai.named} of {ai.asked}</b> answers.
        </p>
      </div>
      <div className={styles.aiKpis}>
        <div><b>{ai.mentionRate}%</b><span>Answers that name you</span></div>
        <div><b>{ai.avgPosition == null ? '—' : `#${ai.avgPosition}`}</b><span>Your spot when named (1 = first)</span></div>
        <div><b>{ai.shareOfVoice}%</b><span>Your share of all restaurants named</span></div>
      </div>
      {ai.topRivals.length > 0 && (
        <p className={styles.aiRivals}>
          Named instead of you most often: {ai.topRivals.map((r) => r.name).join(', ')}
        </p>
      )}
      {ai.missed.length > 0 && (
        <div className={styles.aiMissed}>
          <p className={styles.checksHeading}>Questions where you were missing</p>
          {ai.missed.map((m) => (
            <div key={m.q} className={styles.aiGap}>
              <span>"{m.q}"</span>
              {m.instead.length > 0 && <small>AI named: {m.instead.join(', ')}</small>}
            </div>
          ))}
        </div>
      )}
      <div className={styles.aiFix}>
        <div>
          <b>Want AI to recommend you?</b>
          <span>One-time AI visibility fix: we work on what keeps AI from naming you, like your listing details, structured data and mentions on trusted sites. Quoted for your restaurant.</span>
        </div>
        <div className={styles.aiFixBtns}>
          <a
            href={`${WHATSAPP}?text=${encodeURIComponent(`Hi, I saw the AI visibility report for ${name} (score ${ai.score}/100). I'd like a quote for the one-time AI visibility fix.`)}`}
            target="_blank" rel="noopener noreferrer"
            onClick={() => track('ai_fix_contact', { restaurant_name: name, method: 'whatsapp', score: ai.score })}
          >Contact us on WhatsApp</a>
          <a
            href={mailtoContact(`AI visibility fix: ${name}`)}
            onClick={() => track('ai_fix_contact', { restaurant_name: name, method: 'email', score: ai.score })}
          >Email us</a>
        </div>
      </div>
      <p className={styles.aiNote}>
        An AI assistant with live web search{date ? `, asked ${date}` : ''}. AI answers change between people and over time, so treat this as a snapshot.
      </p>
    </section>
  );
}

// Shared pricing block — Featured / Premium, prices from lib/siteConfig.js
function PricingTiers({ needsFeatured, needsPremium, heading, ctaHref, ctaLabel }) {
  return (
    <div className={styles.upsellBox}>
      <p className={styles.upsellHeading}>{heading}</p>
      <div className={styles.tierRow}>
        {needsFeatured && (
          <div className={styles.tierCard}>
            <span className={styles.tierLabel}>Featured</span>
            <span className={styles.tierPrice}>{splitPrice(PRICE_FEATURED).amount}<span>{splitPrice(PRICE_FEATURED).period}</span></span>
            <ul className={styles.tierFeatures}>
              <li>Everything in Free</li>
              <li>Highlighted card styling</li>
              <li>Priority placement within your cuisine</li>
            </ul>
          </div>
        )}
        {needsPremium && (
          <div className={`${styles.tierCard} ${styles.tierCardPremium}`}>
            <span className={styles.tierLabel}>Premium</span>
            <span className={styles.tierPrice}>{splitPrice(PRICE_PREMIUM).amount}<span>{splitPrice(PRICE_PREMIUM).period}</span></span>
            <ul className={styles.tierFeatures}>
              <li>Everything in Featured</li>
              <li>Dedicated restaurant page</li>
              <li>Full menu &amp; photo gallery</li>
              <li>Hours, socials &amp; more</li>
            </ul>
          </div>
        )}
      </div>
      <a href={ctaHref} className={styles.ctaBtn}>{ctaLabel}</a>
    </div>
  );
}

function ReportCard({ data, onReset }) {
  const { restaurant, checks, score, alternatives } = data;
  const isListed = Boolean(checks.listed);
  const needsFeatured = !checks.verified || !checks.phone || !checks.hours;
  const needsPremium = !checks.photo || !checks.description;

  return (
    <div className={styles.resultCard}>
      <div className={styles.reportHeader}>
        <span className={styles.reportBadge}>Visibility Report</span>
      </div>

      <div className={styles.restaurantHeader}>
        <div>
          <h2 className={styles.restaurantName}>{restaurant.name}</h2>
          <p className={styles.restaurantMeta}>
            {[restaurant.cuisine, restaurant.neighborhood].filter(Boolean).join(' · ')}
            {restaurant.address && <><br /><span className={styles.address}>{restaurant.address}</span></>}
          </p>
        </div>
        {restaurant.rating && (
          <div className={styles.ratingBadge}>★ {restaurant.rating}</div>
        )}
      </div>

      {(restaurant.family_friendly || restaurant.delivery_available) && (
        <div className={styles.tagRow}>
          {restaurant.family_friendly && <span className={styles.tag}>Family friendly</span>}
          {restaurant.delivery_available && <span className={styles.tag}>Delivery available</span>}
        </div>
      )}

      {data.ai && <AiPanel ai={data.ai} name={restaurant.name} />}

      <ScoreRing score={score} />

      <hr className={styles.divider} />

      <p className={styles.checksHeading}>Your listing on this site</p>
      <ul className={styles.checkList}>
        {Object.entries(checks).map(([key, val]) => (
          <CheckItem
            key={key}
            type={key}
            passes={val}
            isWarn={!val && key === 'verified'}
            copyOverride={key === 'listed' ? listedCopy(data.listedCount, data.listingState) : undefined}
          />
        ))}
      </ul>

      {!isListed && <CertificateBox name={restaurant.name} />}

      {isListed && (needsFeatured || needsPremium) && (
        <PricingTiers
          needsFeatured={needsFeatured}
          needsPremium={needsPremium}
          heading="Fix these issues and get more customers"
          ctaHref={restaurant.name ? claimHref(restaurant.name) : '/advertise'}
          ctaLabel="Claim my listing →"
        />
      )}

      {score === 100 && (
        <div className={styles.perfectBox}>
          <p>Your listing is fully optimized! You're showing up everywhere halal food seekers are looking.</p>
        </div>
      )}

      {alternatives.length > 0 && (
        <p className={styles.altNote}>
          Not your restaurant?{' '}
          {alternatives.map((a, i) => (
            <span key={i}>
              <button className={styles.altBtn} onClick={() => onReset(a.name)}>
                {a.name}
              </button>
              {i < alternatives.length - 1 ? ' or ' : ''}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

// Paying never gets a restaurant listed, so unlisted places see the free
// certificate route instead of paid tiers.
function CertificateBox({ name }) {
  return (
    <div className={styles.upsellBox}>
      <p className={styles.upsellHeading}>Get listed for free</p>
      <p className={styles.restaurantMeta}>
        We list every restaurant with a current HMS or HFSAA Zabihah certificate, at no cost. Send us the certificate and we match it to the certifier&apos;s record.
      </p>
      <a
        href="/not-listed-yet"
        className={styles.ctaBtn}
        onClick={() => track('grade_certificate_cta', { restaurant_name: name || '' })}
      >Send my certificate →</a>
    </div>
  );
}

function NotFoundCard({ query, listedCount }) {
  return (
    <div className={styles.resultCard}>
      <div className={styles.reportHeader}>
        <span className={styles.reportBadge}>Visibility Report</span>
      </div>
      <h2 className={styles.restaurantName} style={{ color: '#b91c1c', marginTop: '0.75rem' }}>
        "{query}" not found
      </h2>
      <p className={styles.restaurantMeta} style={{ marginBottom: '1rem' }}>
        We couldn&apos;t find a match. Our directory lists {listedCount ?? 'only'} Chicago halal restaurants, each checked against the HMS or HFSAA Zabihah certified list.
      </p>
      <ul className={styles.checkList}>
        <li className={`${styles.checkItem} ${styles.checkFail}`}>
          <span className={styles.checkIcon}>✕</span>
          <span className={styles.checkText}>Not listed — invisible to halal food seekers in Chicago</span>
        </li>
        <li className={`${styles.checkItem} ${styles.checkFail}`}>
          <span className={styles.checkIcon}>✕</span>
          <span className={styles.checkText}>Missing from "best halal [cuisine] in [neighborhood]" searches</span>
        </li>
      </ul>

      <CertificateBox name={query} />
    </div>
  );
}

const EXAMPLE_QUERIES = ['Sabri Nihari', 'Bundoo Khan', 'Ghareeb Nawaz'];

export default function VisibilityReportClient({ initialQuery }) {
  const [query, setQuery] = useState(initialQuery || '');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (initialQuery) runReport(initialQuery);
  }, []);

  async function runReport(q = query) {
    const trimmed = (q || '').trim();
    if (trimmed.length < 2) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`/api/grade?q=${encodeURIComponent(trimmed)}`);
      if (!res.ok) throw new Error('API error');
      const data = await res.json();
      setResult(data);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleReset(name) {
    setQuery(name);
    runReport(name);
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.searchRow}>
        <input
          type="text"
          ref={inputRef}
          className={styles.searchInput}
          placeholder="Enter your restaurant name..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && runReport()}
        />
        <button
          className={styles.searchBtn}
          onClick={() => runReport()}
          disabled={loading}
        >
          {loading ? 'Checking...' : 'Get my report →'}
        </button>
      </div>

      {error && <p className={styles.errorMsg}>{error}</p>}

      {loading && (
        <div className={styles.loadingCard}>
          <div className={styles.loadingBar} />
          <p>Generating your visibility report...</p>
        </div>
      )}

      {result && !loading && (
        result.found
          ? <ReportCard data={result} onReset={handleReset} />
          : <NotFoundCard query={result.query} listedCount={result.listedCount} />
      )}

      {!result && !loading && (
        <div className={styles.examples}>
          <p className={styles.examplesLabel}>Try searching for:</p>
          <div className={styles.examplePills}>
            {EXAMPLE_QUERIES.map(name => (
              <button
                key={name}
                className={styles.examplePill}
                onClick={() => { setQuery(name); runReport(name); }}
              >
                {name}
              </button>
            ))}
            <button
              className={styles.examplePill}
              onClick={() => inputRef.current?.focus()}
            >
              Search yours ↑
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
