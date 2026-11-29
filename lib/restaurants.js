// Per-restaurant pages at chicagohalalrestaurants.com/{slug}.
//
// A restaurant gets its own page ONLY when its entry in
// app/data/restaurants.json has a "slug". Everything else on the page is
// optional and shown only when present:
//
//   "slug":      "sabri-nihari"                (required for a page)
//   "order_url": "https://..."                 (Order online button)
//   "phone":     "(773) 555-0100"              (Call button)
//   "hours_json": { "timezone": "America/Chicago",
//                   "mon": [["11:00","22:00"]], "tue": [], ... }
//   "photos":    ["/restaurants/sabri-nihari/1.jpg", ...]
//                or [{ "src": "...", "alt": "Chicken karahi" }, ...]
//
// The slug MUST be the same as this restaurant's "slug" in the text-back
// seed file (textback/db/seed/restaurants.json), because the text-back SMS
// links to /{slug}. hours_json uses the same shape as the text-back seed, so
// you can copy it across unchanged.
//
// The build fails with a clear message if two restaurants share a slug, a
// slug is badly formatted, or a slug would clash with one of the site's own
// pages. This file has no server-only code, so the client-side directory can
// import it too.

// Same rule the text-back database enforces on its slug column.
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Top-level folders in app/ that already own a URL. A restaurant page at one
// of these would never be reached, so the build refuses them.
// If you add a new top-level page folder, add its name here too.
export const RESERVED_SLUGS = [
  'about',
  'advertise',
  'api',
  'blog',
  'claim',
  'grade',
  'marketing-studio',
  'neighborhood',
  'studio',
];

export function hasPage(r) {
  return typeof r?.slug === 'string' && r.slug.length > 0;
}

export function pagePath(r) {
  return `/${r.slug}`;
}

/** Checks every slug and returns the restaurants that have a page. Throws on any problem. */
export function restaurantsWithPages(restaurants) {
  const withPages = restaurants.filter(hasPage);
  const problems = [];
  const seen = new Map();
  for (const r of withPages) {
    if (!SLUG_PATTERN.test(r.slug)) {
      problems.push(`"${r.slug}" (${r.name}): use lowercase letters, numbers and single dashes only`);
    }
    if (RESERVED_SLUGS.includes(r.slug)) {
      problems.push(`"${r.slug}" (${r.name}): this address is already used by a page on the site`);
    }
    if (seen.has(r.slug)) {
      problems.push(`"${r.slug}" is used by both "${seen.get(r.slug)}" and "${r.name}"`);
    }
    seen.set(r.slug, r.name);
  }
  if (problems.length) {
    throw new Error(`Restaurant page slugs in app/data/restaurants.json need fixing:\n  - ${problems.join('\n  - ')}`);
  }
  return withPages;
}

export function findBySlug(restaurants, slug) {
  return restaurantsWithPages(restaurants).find((r) => r.slug === slug) ?? null;
}

/** Photos as [{ src, alt }], skipping anything without a src. */
export function photoList(r) {
  if (!Array.isArray(r.photos)) return [];
  return r.photos
    .map((p) => (typeof p === 'string' ? { src: p, alt: '' } : { src: p?.src, alt: p?.alt ?? '' }))
    .filter((p) => typeof p.src === 'string' && p.src.length > 0);
}

export function mapsSearchUrl(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function mapsDirectionsUrl(address) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

// --- Opening hours ----------------------------------------------------------
// Same hours_json shape as lib/textback/hours.ts:
// - [] means closed that day.
// - A close time at or before the open time (["11:00","02:00"]) runs past midnight.
// - "00:00" as a close time means midnight.

const WEEK = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
];

/** "14:30" -> "2:30 PM", "00:00" -> "12 AM" */
function timeLabel(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''} ${suffix}`;
}

/** [{ day: "Monday", text: "11 AM – 10 PM" }, ...], or [] when hours are not set. */
export function weeklyHours(hoursJson) {
  if (!hoursJson || typeof hoursJson !== 'object') return [];
  if (!WEEK.some(([key]) => key in hoursJson)) return [];
  return WEEK.map(([key, day]) => {
    const ranges = Array.isArray(hoursJson[key]) ? hoursJson[key] : [];
    const text = ranges.length === 0
      ? 'Closed'
      : ranges.map(([open, close]) => `${timeLabel(open)} – ${timeLabel(close)}`).join(', ');
    return { day, text };
  });
}
