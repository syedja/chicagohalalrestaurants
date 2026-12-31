// Site-wide config for owner onboarding: contact, pricing and payment links.
// This is the ONLY place these values live. Every page imports from here.
//
// The URLs can also be set in Vercel as environment variables (Project →
// Settings → Environment Variables) without a code change:
//   NEXT_PUBLIC_STRIPE_FEATURED_URL, NEXT_PUBLIC_STRIPE_FEATURED_MONTHLY_URL,
//   NEXT_PUBLIC_CLAIM_FORM_URL
// An env var, when set, wins over the value written below.

export const CONTACT_EMAIL = 'info@chicagohalalrestaurants.com';

// Where "Suggest a restaurant" and "Report a listing" submissions are emailed.
export const FORMS_EMAIL = 'chicagohalalrestaurants@gmail.com';

// Stripe Payment Link for the Featured tier ($99/yr).
export const STRIPE_FEATURED_URL =
  process.env.NEXT_PUBLIC_STRIPE_FEATURED_URL || 'https://buy.stripe.com/14A9ASgP36e74Qgevt0gw02';

// Stripe Payment Link for Featured, monthly ($10/mo).
// Until a link is pasted here (or set in Vercel), the monthly button emails us.
export const STRIPE_FEATURED_MONTHLY_URL =
  process.env.NEXT_PUBLIC_STRIPE_FEATURED_MONTHLY_URL || 'https://buy.stripe.com/9B6cN4aqFbyrciIafd0gw04';

// Plans (Dec 29, 2026): Free and Featured only. Premium was retired.

// Tally claim form.
export const CLAIM_FORM_URL =
  process.env.NEXT_PUBLIC_CLAIM_FORM_URL || 'https://tally.so/r/o9GBJN';

// Name of the Tally hidden field that receives the restaurant name.
// The form must have a hidden field named exactly this (type /hidden in Tally).
export const CLAIM_FORM_PREFILL_PARAM = 'restaurant';

// Featured is the Founding Partner rate, locked for the first 25 restaurants.
export const PRICE_FEATURED = '$99/yr';

// Monthly option (Dec 29, 2026): month to month, cancel anytime.
// Yearly saves about 2 months compared with paying monthly.
export const PRICE_FEATURED_MONTHLY = '$10/mo';

export const FOUNDING_PARTNER_NOTE = 'Founding Partner rate — locked for the first 25 restaurants.';

// True only for a real http(s) URL, not a "<paste ...>" placeholder.
export function isRealUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

export function mailtoContact(subject) {
  return subject
    ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`
    : `mailto:${CONTACT_EMAIL}`;
}

// Use the URL if it is set; otherwise fall back to emailing us.
export function linkOrMailto(url, subject) {
  return isRealUrl(url) ? url : mailtoContact(subject);
}

// Splits "$99/yr" into { amount: "$99", period: "/yr" } for display.
export function splitPrice(price) {
  const i = price.indexOf('/');
  return i === -1 ? { amount: price, period: '' } : { amount: price.slice(0, i), period: price.slice(i) };
}

export function claimHref(restaurantName) {
  return restaurantName ? `/claim?restaurant=${encodeURIComponent(restaurantName)}` : '/claim';
}
