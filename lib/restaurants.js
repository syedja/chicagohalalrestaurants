// Shared restaurant helpers: trust model, slugs and labels.
// Data lives in app/data/restaurants.json (plain array).
//
// Trust fields (Phase 1):
//   certStatus     'certified' | 'unverified' (default 'unverified')
//   certBody       'HFSAA' | 'HMS' | 'IFANCA'  (required when certified)
//   certNumber     optional text
//   certCheckedAt  'YYYY-MM-DD', the date Syed confirmed it (required when certified)
//   certCovers     optional text, e.g. "All meat" or "Chicken only"
//
// A restaurant shows the Zabihah badge ONLY when certStatus is 'certified'
// AND certBody AND certCheckedAt are present. Never fill these in by guess.

export const CERT_BODIES = [
  { name: 'HFSAA', full: 'Halal Food Standards Alliance of America' },
  { name: 'HMS', full: 'Halal Monitoring Services' },
  { name: 'IFANCA', full: 'Islamic Food and Nutrition Council of America' },
];

export const RECHECK_MONTHS = 12;

export function isCertified(r) {
  return r?.certStatus === 'certified' && Boolean(r.certBody) && Boolean(r.certCheckedAt);
}

export function formatCheckedDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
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
