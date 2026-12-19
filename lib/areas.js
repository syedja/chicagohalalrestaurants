// Area pages and where to send visitors when an area or cuisine page has no
// certified listings left (for example after a certificate lapses).
//
// NEARBY_AREAS lists every area slug the site has ever had a page for, with
// the nearest other areas in order. A removed page redirects (308) to the
// closest page that still has listings, so old links and search results keep
// working. Unknown slugs still get a 404.

export const NEARBY_AREAS = {
  chicago: ['devon-ave', 'evanston', 'skokie'],
  'devon-ave': ['chicago', 'skokie', 'evanston'],
  'hyde-park': ['chicago', 'devon-ave'],
  'logan-square': ['chicago', 'devon-ave'],
  evanston: ['skokie', 'devon-ave', 'chicago'],
  skokie: ['evanston', 'devon-ave', 'chicago'],
  bridgeview: ['oak-lawn', 'orland-park', 'chicago'],
  'oak-lawn': ['bridgeview', 'orland-park', 'chicago'],
  'orland-park': ['bridgeview', 'oak-lawn', 'chicago'],
  lombard: ['glendale-heights', 'naperville', 'schaumburg'],
  'glendale-heights': ['lombard', 'schaumburg', 'naperville'],
  naperville: ['lombard', 'glendale-heights', 'schaumburg'],
  schaumburg: ['glendale-heights', 'lombard', 'skokie'],
};

export function isKnownArea(slug) {
  return Object.prototype.hasOwnProperty.call(NEARBY_AREAS, slug);
}

// The area itself, or the nearest area that has listings, or null.
export function closestLiveArea(slug, liveAreas) {
  const live = new Set(liveAreas);
  if (live.has(slug)) return slug;
  for (const near of NEARBY_AREAS[slug] || []) {
    if (live.has(near)) return near;
  }
  return null;
}

// Where /neighborhood/{slug} should send a visitor when it has no listings.
// Returns a path, or null for a slug the site never had (404).
export function areaRedirectPath(slug, restaurants) {
  if (!isKnownArea(slug)) return null;
  const target = closestLiveArea(slug, restaurants.map((r) => r.neighborhood));
  return target ? `/neighborhood/${target}` : '/';
}

// Where /{cuisine}/{area} should send a visitor when it has no listings:
// the same cuisine in the nearest area that has it, else the nearest area
// page, else the homepage. Returns null for a page the site never had (404).
// The 'chicago' area page lists the cuisine across the whole region.
export function cuisineRedirectPath(cuisine, area, restaurants, knownCuisines) {
  if (!isKnownArea(area) || !knownCuisines.includes(cuisine)) return null;
  const withCuisine = restaurants.filter((r) => r.cuisine === cuisine);
  if (withCuisine.length > 0) {
    const areas = new Set(withCuisine.map((r) => r.neighborhood));
    for (const near of NEARBY_AREAS[area]) {
      if (near === 'chicago' || areas.has(near)) return `/${cuisine}/${near}`;
    }
    return `/${cuisine}/chicago`;
  }
  return areaRedirectPath(area, restaurants) || '/';
}
