// Public certificate check pages: /verify/<slug>.
//
// Each listed restaurant gets one stable address that its window sticker QR
// code and website badge point to. The page always shows today's state from
// the data (certified, being rechecked, or gone), so a badge can never claim
// more than the certifier record does.
//
// The slug always includes the town, so a chain opening a second location
// does not change the address already printed on the first one's sticker.
// A restaurant can carry an explicit `verifySlug` in restaurants.json to pin
// its address by hand.

import { publicRestaurants, slugify, todayInChicago } from '@/lib/restaurants';

export const SITE_URL = 'https://www.chicagohalalrestaurants.com';

// "2502 W Devon Ave, Chicago, IL 60659, USA" -> "chicago"
export function cityFromAddress(address) {
  const parts = (address || '').split(',').map((p) => p.trim()).filter(Boolean);
  const stateIdx = parts.findIndex((p) => /^[A-Z]{2}(\s+\d{5})?/.test(p));
  const city = stateIdx > 0 ? parts[stateIdx - 1] : parts[1] || '';
  return slugify(city);
}

function baseSlug(r) {
  if (r.verifySlug) return r.verifySlug;
  const city = cityFromAddress(r.address);
  return city ? `${slugify(r.name)}-${city}` : slugify(r.name);
}

function streetNumber(address) {
  const m = (address || '').match(/^\s*(\d+)/);
  return m ? m[1] : '';
}

// Map of slug -> restaurant for every restaurant shown publicly today.
export function verifyIndex(all, today = todayInChicago()) {
  const shown = publicRestaurants(all, today);
  const counts = new Map();
  for (const r of shown) {
    const s = baseSlug(r);
    counts.set(s, (counts.get(s) || 0) + 1);
  }
  const index = new Map();
  for (const r of shown) {
    let s = baseSlug(r);
    if (counts.get(s) > 1 && !r.verifySlug) {
      const n = streetNumber(r.address);
      if (n) s = `${s}-${n}`;
    }
    index.set(s, r);
  }
  return index;
}

export function verifyPath(slug) {
  return `/verify/${slug}`;
}

export function verifyUrl(slug) {
  return `${SITE_URL}${verifyPath(slug)}`;
}

// HTML an owner pastes into their own website. Plain link + image, no script.
export function badgeEmbedHtml(slug, name) {
  const url = verifyUrl(slug);
  const alt = `${name}: Zabihah certificate checked by Chicago Halal Restaurants`;
  return `<a href="${url}" target="_blank" rel="noopener"><img src="${url}/badge.svg" alt="${alt.replace(/"/g, '&quot;')}" width="260" height="84"></a>`;
}
