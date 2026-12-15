'use client';

import { useEffect, useRef, useState } from 'react';
import { mailtoContact, claimHref } from '@/lib/siteConfig';

const FOREST = '#14352a';
const GOLD = '#c9a227';
const LEVEL = {
  error: { label: 'Fix first', color: '#b91c1c', bg: '#fef2f2' },
  warning: { label: 'Fix soon', color: '#b45309', bg: '#fffbeb' },
  notice: { label: 'Nice to have', color: '#475569', bg: '#f8fafc' },
};
const GRADE_COLOR = { A: '#15803d', B: '#16a34a', C: '#ca8a04', D: '#ea580c', F: '#dc2626' };
const LOADING = ['Visiting your website…', 'Reading it like Google does…', 'Looking for “halal”…', 'Checking your menu and phone…', 'Scanning for hidden spam…'];

function track(name, params) {
  if (typeof window !== 'undefined' && window.gtag) window.gtag('event', name, params);
}

function Finding({ f }) {
  const l = LEVEL[f.level];
  return (
    <li style={{ listStyle: 'none', background: '#fff', border: '1px solid #e5e7eb', borderLeft: `4px solid ${l.color}`, borderRadius: 10, padding: '0.85rem 1rem', marginBottom: 10 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: l.color, background: l.bg, padding: '2px 8px', borderRadius: 20 }}>{l.label}</span>
        <strong style={{ color: '#111', fontSize: 15 }}>{f.heading}</strong>
      </div>
      <p style={{ margin: '0.4rem 0 0', color: '#374151', fontSize: 14, lineHeight: 1.55 }}>{f.recommendation}</p>
      {f.detail && <p style={{ margin: '0.35rem 0 0', color: '#6b7280', fontSize: 13, wordBreak: 'break-word' }}>Found: <em>{f.detail}</em></p>}
    </li>
  );
}

function ScoreRing({ score, grade }) {
  const r = 52, c = 2 * Math.PI * r;
  const color = GRADE_COLOR[grade];
  return (
    <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={`Score ${score} out of 100, grade ${grade}`}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="#e5e7eb" strokeWidth="12" />
      <circle cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} transform="rotate(-90 70 70)" />
      <text x="70" y="68" textAnchor="middle" fontSize="38" fontWeight="700" fill="#111">{score}</text>
      <text x="70" y="94" textAnchor="middle" fontSize="15" fill={color} fontWeight="700">Grade {grade}</text>
    </svg>
  );
}

function ReviewCta({ url, score }) {
  const subject = `Free SEO review request: ${url}${score != null ? ` (score ${score})` : ''}`;
  return (
    <div style={{ background: FOREST, color: '#fff', borderRadius: 14, padding: '1.5rem', marginTop: '1.5rem', textAlign: 'center' }}>
      <h3 style={{ margin: '0 0 0.4rem', fontFamily: 'Fraunces, Georgia, serif', fontSize: 22 }}>Want us to fix this with you?</h3>
      <p style={{ margin: '0 0 1rem', color: '#d6e2da', lineHeight: 1.55 }}>
        Get a free 1-page action plan from a real person, including a check of your Google Maps listing.
        Made for Chicago halal restaurants.
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <a href={mailtoContact(subject)} onClick={() => track('seo_review_request', { site: url, score })}
          style={{ background: GOLD, color: FOREST, fontWeight: 700, padding: '12px 20px', borderRadius: 8, textDecoration: 'none' }}>
          Get my free human review
        </a>
        <a href={claimHref()} onClick={() => track('seo_claim_click', { site: url })}
          style={{ border: '1.5px solid #fff', color: '#fff', fontWeight: 600, padding: '11px 18px', borderRadius: 8, textDecoration: 'none' }}>
          Claim your free directory listing
        </a>
      </div>
    </div>
  );
}

export default function SeoCheckupClient({ initialUrl = '' }) {
  const [url, setUrl] = useState(initialUrl);
  const [state, setState] = useState({ phase: 'idle' });
  const [tick, setTick] = useState(0);
  const resultsRef = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    if (state.phase !== 'loading') return;
    const id = setInterval(() => setTick((t) => t + 1), 1800);
    return () => clearInterval(id);
  }, [state.phase]);

  async function run(target) {
    const value = (target ?? url).trim();
    if (!value) { setState({ phase: 'error', error: 'Type your restaurant website, e.g. myrestaurant.com' }); return; }
    setTick(0);
    setState({ phase: 'loading' });
    track('seo_check_start', { site: value });
    try {
      const res = await fetch('/api/seo-check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: value }) });
      const data = await res.json();
      if (!res.ok) { setState({ phase: 'error', error: data.error || 'Something went wrong.' }); return; }
      setState({ phase: 'done', report: data });
      track('seo_check_done', { site: value, score: data.score, status: data.status });
      const u = new URL(window.location.href);
      u.searchParams.set('url', value);
      window.history.replaceState(null, '', u);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch {
      setState({ phase: 'error', error: 'Network problem. Please try again.' });
    }
  }

  useEffect(() => {
    if (initialUrl && !started.current) { started.current = true; run(initialUrl); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  const r = state.report;

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}
        style={{ display: 'flex', gap: 8, maxWidth: 560, margin: '0 auto', flexWrap: 'wrap' }}>
        <label htmlFor="seo-url" style={{ position: 'absolute', left: -9999 }}>Your restaurant website</label>
        <input id="seo-url" type="text" inputMode="url" autoComplete="url" placeholder="yourrestaurant.com"
          value={url} onChange={(e) => setUrl(e.target.value)}
          style={{ flex: '1 1 260px', fontSize: 17, padding: '14px 16px', borderRadius: 10, border: '2px solid transparent', outline: 'none', color: '#111' }} />
        <button type="submit" disabled={state.phase === 'loading'}
          style={{ flex: '0 0 auto', background: GOLD, color: FOREST, fontWeight: 700, fontSize: 17, padding: '14px 22px', borderRadius: 10, border: 0, cursor: 'pointer', opacity: state.phase === 'loading' ? 0.7 : 1 }}>
          {state.phase === 'loading' ? 'Checking…' : 'Check my SEO'}
        </button>
      </form>

      {state.phase === 'loading' && (
        <p aria-live="polite" style={{ marginTop: 16, color: '#f5e7b8', fontWeight: 500 }}>{LOADING[tick % LOADING.length]}</p>
      )}
      {state.phase === 'error' && (
        <p role="alert" style={{ marginTop: 16, background: '#fef2f2', color: '#991b1b', padding: '10px 14px', borderRadius: 8, display: 'inline-block' }}>{state.error}</p>
      )}

      {state.phase === 'done' && (
        <div ref={resultsRef} style={{ textAlign: 'left', background: '#f7f3e8', color: '#111', borderRadius: 16, padding: '1.5rem', marginTop: '2rem', scrollMarginTop: 72 }}>
          {r.status !== 'ok' ? (
            <>
              <h2 style={{ margin: '0 0 0.5rem', fontSize: 20 }}>We could not read this website automatically</h2>
              <p style={{ margin: 0, color: '#374151', lineHeight: 1.6 }}>{r.message}</p>
              <ReviewCta url={r.url} />
            </>
          ) : (
            <>
              <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <ScoreRing score={r.score} grade={r.grade} />
                <div style={{ flex: '1 1 240px' }}>
                  <p style={{ margin: 0, fontSize: 13, color: '#6b7280', wordBreak: 'break-all' }}>{r.url}</p>
                  <h2 style={{ margin: '0.25rem 0 0.5rem', fontSize: 22 }}>
                    {r.score >= 80 ? 'Nice work. A few tweaks left.' : r.score >= 60 ? 'Good start, but Google is missing things.' : 'Google is likely sending diners elsewhere.'}
                  </h2>
                  <p style={{ margin: 0, color: '#374151' }}>
                    <strong style={{ color: LEVEL.error.color }}>{r.counts.error}</strong> to fix first ·{' '}
                    <strong style={{ color: LEVEL.warning.color }}>{r.counts.warning}</strong> to fix soon ·{' '}
                    <strong>{r.counts.notice}</strong> nice to have
                  </p>
                </div>
              </div>

              {r.restaurant.length > 0 && (<>
                <h3 style={{ margin: '1.5rem 0 0.75rem', fontSize: 18, color: FOREST }}>🍽️ Restaurant &amp; halal checks</h3>
                <ul style={{ padding: 0, margin: 0 }}>{r.restaurant.map((f) => <Finding key={f.code} f={f} />)}</ul>
              </>)}

              {r.technical.length > 0 && (<>
                <h3 style={{ margin: '1.5rem 0 0.75rem', fontSize: 18, color: FOREST }}>🔧 Technical checks</h3>
                <ul style={{ padding: 0, margin: 0 }}>{r.technical.map((f) => <Finding key={f.code} f={f} />)}</ul>
              </>)}

              {r.passes.length > 0 && (<>
                <h3 style={{ margin: '1.5rem 0 0.75rem', fontSize: 18, color: FOREST }}>✅ Already good</h3>
                <ul style={{ margin: 0, paddingLeft: '1.2rem', color: '#374151', lineHeight: 1.8 }}>{r.passes.map((p) => <li key={p}>{p}</li>)}</ul>
              </>)}

              <ReviewCta url={r.url} score={r.score} />
              <p style={{ fontSize: 12, color: '#6b7280', margin: '1rem 0 0' }}>
                Checked your homepage only, {new Date(r.checkedAt).toLocaleString()}. Rankings also depend on reviews, Google Maps and links from other sites.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
