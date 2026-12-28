// Shared restaurant helpers: listing rule, slugs and labels.
// Data lives in app/data/restaurants.json (plain array).
//
// LISTING RULE (decided Dec 2026): the site lists only restaurants that hold a
// current Zabihah certificate from HMS or HFSAA, matched to the certifier's own
// record. Paying never gets a restaurant listed or keeps it listed.
//
// Listing fields:
//   listingStatus     'listed' | 'rechecking' | 'not_listed'. Missing means "not reviewed yet",
//                     'rechecking' is set by hand when a place drops off its certifier list;
//                     which is treated as not listed.
//   certStatus        'certified' | 'unverified'
//   certBody          'HMS' | 'HFSAA' (required when listed)
//   certNumber        e.g. 'HMS #3283' (HFSAA publishes none)
//   certValidThrough  'YYYY-MM-DD' from the certifier record (HFSAA publishes none)
//   certMeats         array of certified meats, e.g. ['Chicken', 'Beef'];
//                     null when the certifier does not publish a meat-by-meat scope
//   certCheckedAt     'YYYY-MM-DD', the date we matched the certifier record
//   certEvidenceUrl   the certifier page we checked
//   town              town or neighborhood taken from the certifier address
//   statusLog         [{ date, note }] public change log, newest last
//   reviewNote        internal note on why a listing is not listed
//   alsoCertifiedBy   optional second certificate [{ certBody, certNumber, ... }]
//
// Shown states:
//   listed      on the certifier list and inside its valid-through date
//   rechecking  listed, but the valid-through date has passed; still shown with
//               a "certification being rechecked" note until a person decides
//   not_listed  everything else; may appear on the /not-listed-yet page
//
// Never fill these fields in by guess. Only a matched certifier record counts.

export const CERT_BODIES = [
  {
    name: 'HMS',
    full: 'Halal Monitoring Services',
    url: 'https://hmsusa.org/halal-restaurants/chicago-il',
  },
  {
    name: 'HFSAA',
    full: 'Halal Food Standards Alliance of America',
    url: 'https://www.hfsaa.org/chicago',
  },
];

export const ACCEPTED_CERT_BODIES = CERT_BODIES.map((c) => c.name);

export const RECHECK_MONTHS = 12;

// Today's date as YYYY-MM-DD in Chicago time.
export function todayInChicago(now = new Date()) {
  return now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
}

export function isCertified(r) {
  return (
    r?.certStatus === 'certified' &&
    ACCEPTED_CERT_BODIES.includes(r.certBody) &&
    Boolean(r.certCheckedAt)
  );
}

// 'listed' | 'rechecking' | 'not_listed'
export function listingState(r, today = todayInChicago()) {
  const status = r?.listingStatus;
  if ((status !== 'listed' && status !== 'rechecking') || !isCertified(r)) return 'not_listed';
  if (status === 'rechecking') return 'rechecking';
  if (r.certValidThrough && r.certValidThrough < today) return 'rechecking';
  return 'listed';
}

// Restaurants shown in the directory: listed plus rechecking.
export function publicRestaurants(all, today = todayInChicago()) {
  return all.filter((r) => listingState(r, today) !== 'not_listed');
}

// Restaurants with no confirmed certificate yet, for the /not-listed-yet page.
export function notListedRestaurants(all, today = todayInChicago()) {
  return all.filter((r) => listingState(r, today) === 'not_listed');
}

export function formatCheckedDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

// "Chicken, Lamb and Beef", or '' when the scope is not published.
export function formatMeats(meats) {
  if (!Array.isArray(meats) || meats.length === 0) return '';
  if (meats.length === 1) return meats[0];
  return `${meats.slice(0, -1).join(', ')} and ${meats[meats.length - 1]}`;
}

export function slugify(str) {
  return (str || '')
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function prettify(slug) {
  if (!slug) return '';
  return slug
    .split('-')
    .map((w) => (w.length ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

// Counts shown on the site ("N restaurants listed"), always from the data so
// no page claims a number it does not have.
export function directoryStats(all, today = todayInChicago()) {
  const shown = publicRestaurants(all, today);
  return {
    listed: shown.length,
    areas: new Set(shown.map((r) => r.neighborhood)).size,
    cuisines: new Set(shown.map((r) => r.cuisine)).size,
  };
}
