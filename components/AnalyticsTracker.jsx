'use client';

import { useEffect } from 'react';

/**
 * AnalyticsTracker — sends GA4 events for clicks that show value to owners.
 *
 * One document-level listener, so no per-link wiring is needed. A link inside
 * an element with data-restaurant="Name" is credited to that restaurant.
 *
 * Events (register restaurant_name as a custom dimension in GA4):
 *   directions_click  — Google Maps link          { restaurant_name }
 *   restaurant_page_click — "View full page" link  { restaurant_name }
 *   order_click       — "Order online" on a /{slug} page { restaurant_name }
 *   claim_click       — "Claim or fix it" / /claim { restaurant_name }
 *   contact_click     — WhatsApp / phone / email   { method }
 *   plan_checkout_click — Stripe buy link          { plan_url }
 *   listing_open      — card expanded in directory (sent by RestaurantDirectory)
 * Page views and generic outbound clicks come from GA4 enhanced measurement.
 */

export function trackEvent(name, params = {}) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', name, params);
}

function classify(href) {
  if (/google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo\.gl/i.test(href)) return ['directions_click', {}];
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)/i.test(href)) return ['contact_click', { method: 'whatsapp' }];
  if (/^tel:/i.test(href)) return ['contact_click', { method: 'phone' }];
  if (/^mailto:/i.test(href)) return ['contact_click', { method: 'email' }];
  if (/buy\.stripe\.com/i.test(href)) return ['plan_checkout_click', { plan_url: href }];
  if (/\/claim(\?|$|#)|tally\.so/i.test(href)) return ['claim_click', {}];
  return null;
}

export default function AnalyticsTracker() {
  useEffect(() => {
    function onClick(e) {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      const holder = a.closest('[data-restaurant]');
      const restaurant = holder ? holder.getAttribute('data-restaurant') : undefined;
      const params = { page_path: window.location.pathname };
      if (restaurant) params.restaurant_name = restaurant;

      if (a.dataset.track) {
        trackEvent(a.dataset.track, params);
        return;
      }
      const hit = classify(href);
      if (hit) {
        trackEvent(hit[0], { ...params, ...hit[1] });
      }
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
