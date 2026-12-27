'use client';

import { useEffect, useRef, useState } from 'react';
import { FORMS_EMAIL } from '@/lib/siteConfig';
import { trackEvent } from '@/components/AnalyticsTracker';
import styles from './FeedbackForms.module.css';

// "Suggest a restaurant" and "Report a listing" forms.
// Submissions are emailed through FormSubmit (formsubmit.co) to FORMS_EMAIL.
// The very first submission triggers a one-time activation email to that inbox;
// click "Activate" in it once and every later submission is delivered.

const FORMS = {
  suggest: {
    title: 'Suggest a restaurant',
    intro: "Know a halal place we're missing? Tell us and we'll check it before it's listed.",
    restaurantLabel: 'Restaurant name and area',
    detailsLabel: 'Anything we should know? (certifier, address, website)',
    detailsRequired: false,
    subject: 'Suggest a restaurant',
  },
  certificate: {
    title: 'Send a certificate',
    intro: 'We list restaurants certified by HMS or HFSAA. Tell us which certifier and, if you have it, the certificate number. We match it to the certifier\'s own record, and listing is free.',
    restaurantLabel: 'Restaurant name and address',
    detailsLabel: 'Certifier (HMS or HFSAA) and certificate number',
    detailsRequired: true,
    subject: 'Certificate for listing',
  },
  renewal: {
    title: 'Send your new certificate',
    intro: 'Got your 2027 certificate from HMS or HFSAA? Tell us the new certificate number and valid-through date. We match it to the certifier\'s own record and restore your badge. This is free.',
    restaurantLabel: 'Restaurant name and address',
    detailsLabel: 'Certifier, certificate number and new valid-through date',
    detailsRequired: true,
    subject: 'Certificate renewal',
  },
  report: {
    title: 'Report a listing',
    intro: 'Spotted something wrong? Closed, wrong address, not halal, wrong certifier. Tell us and we will fix it.',
    restaurantLabel: 'Which restaurant?',
    detailsLabel: "What's wrong?",
    detailsRequired: true,
    subject: 'Report a listing',
  },
};

export function openFeedbackForm(kind = 'suggest', restaurant = '') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('chr:open-form', { detail: { kind, restaurant } }));
}

export function FeedbackButton({ kind = 'suggest', restaurant = '', className, children }) {
  return (
    <button type="button" className={className} onClick={() => openFeedbackForm(kind, restaurant)}>
      {children}
    </button>
  );
}

export default function FeedbackForms() {
  const dialogRef = useRef(null);
  const [kind, setKind] = useState('suggest');
  const [restaurant, setRestaurant] = useState('');
  const [state, setState] = useState('idle'); // idle | sending | sent | error

  useEffect(() => {
    const onOpen = (e) => {
      setKind(FORMS[e.detail?.kind] ? e.detail.kind : 'suggest');
      setRestaurant(e.detail?.restaurant || '');
      setState('idle');
      dialogRef.current?.showModal();
    };
    window.addEventListener('chr:open-form', onOpen);
    return () => window.removeEventListener('chr:open-form', onOpen);
  }, []);

  const f = FORMS[kind];

  async function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (fd.get('_honey')) return; // bot trap
    setState('sending');
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${FORMS_EMAIL}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: `ChicagoHalalRestaurants.com: ${f.subject}`,
          _template: 'table',
          _captcha: 'false',
          Form: f.title,
          Name: fd.get('name') || '',
          Restaurant: fd.get('restaurant') || '',
          Details: fd.get('details') || '',
          Contact: fd.get('contact') || '',
          Page: window.location.href,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === 'false' || json.success === false) throw new Error('send failed');
      setState('sent');
      trackEvent(kind === 'report' ? 'report_listing_submit' : kind === 'certificate' ? 'certificate_submit' : kind === 'renewal' ? 'renewal_submit' : 'suggest_restaurant_submit', {
        restaurant_name: fd.get('restaurant') || '',
      });
    } catch {
      setState('error');
    }
  }

  return (
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="fb-title" onClick={(e) => { if (e.target === dialogRef.current) dialogRef.current.close(); }}>
      <div className={styles.panel}>
        <button type="button" className={styles.close} onClick={() => dialogRef.current?.close()} aria-label="Close">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
        <h2 id="fb-title" className={styles.title}>{f.title}</h2>

        {state === 'sent' ? (
          <div className={styles.done}>
            <p><strong>Thank you.</strong> We got it and will look into it.</p>
            <button type="button" className={styles.primary} onClick={() => dialogRef.current?.close()}>Close</button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className={styles.form} key={`${kind}-${restaurant}`}>
            <p className={styles.intro}>{f.intro}</p>
            <input type="text" name="_honey" tabIndex={-1} autoComplete="off" className={styles.honey} aria-hidden="true" />
            <label className={styles.field}>
              <span>Your name</span>
              <input name="name" type="text" autoComplete="name" />
            </label>
            <label className={styles.field}>
              <span>{f.restaurantLabel} <em>required</em></span>
              <input name="restaurant" type="text" required defaultValue={restaurant} />
            </label>
            <label className={styles.field}>
              <span>{f.detailsLabel} {f.detailsRequired && <em>required</em>}</span>
              <textarea name="details" rows={4} required={f.detailsRequired} />
            </label>
            <label className={styles.field}>
              <span>Email or phone, if you'd like a reply</span>
              <input name="contact" type="text" autoComplete="email" />
            </label>
            {state === 'error' && (
              <p className={styles.error} role="alert">
                That didn't send. Please try again, or WhatsApp us at (630) 210-4365.
              </p>
            )}
            <button type="submit" className={styles.primary} disabled={state === 'sending'}>
              {state === 'sending' ? 'Sending…' : 'Send'}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}

export function FeedbackBand() {
  return (
    <section className={styles.band} aria-label="Help us keep the directory accurate">
      <div className={styles.bandInner}>
        <p className={styles.bandText}>
          <strong>Help keep this list honest.</strong> Tell us about a place we're missing, or a listing that's wrong.
        </p>
        <div className={styles.bandActions}>
          <FeedbackButton kind="suggest" className={styles.bandBtn}>Suggest a restaurant</FeedbackButton>
          <FeedbackButton kind="report" className={`${styles.bandBtn} ${styles.bandBtnGhost}`}>Report a listing</FeedbackButton>
        </div>
      </div>
      <FeedbackForms />
    </section>
  );
}
