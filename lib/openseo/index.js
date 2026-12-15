// OpenSEO core module: analyze(url) -> report with a 0-100 score and grade.
// Reusable by any city site: pass { city: 'chicago' } (see CITY_PROFILES).
import * as cheerio from 'cheerio';
import { fetchPage, fetchText, looksLikeBotWall, UserError } from './fetchPage.js';
import { reviewDocument, reviewResponse, reviewCrawl } from './rules.js';
import { reviewRestaurant, CITY_PROFILES } from './restaurant.js';

export { UserError, CITY_PROFILES };

const PENALTY = { error: 12, warning: 5, notice: 1 };
// Restaurant findings matter most for diners, so they weigh more.
const RESTAURANT_WEIGHT = 1.5;

export function normalizeInput(raw) {
  let s = String(raw || '').trim();
  if (!s) throw new UserError('Type your restaurant website, e.g. myrestaurant.com');
  if (s.length > 300) throw new UserError('That address is too long.');
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  return s;
}

function gradeFor(score) {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 65) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}

export async function analyze(rawUrl, { city = 'chicago' } = {}) {
  const profile = CITY_PROFILES[city] || CITY_PROFILES.chicago;
  let page;
  try {
    page = await fetchPage(normalizeInput(rawUrl));
  } catch (e) {
    // Many small sites only answer on http; try once before giving up.
    if (e instanceof UserError && /^https:\/\//i.test(normalizeInput(rawUrl)) && /connect/.test(e.message)) {
      page = await fetchPage(normalizeInput(rawUrl).replace(/^https:/i, 'http:'));
    } else throw e;
  }

  if (looksLikeBotWall(page)) {
    return { status: 'blocked', url: page.url, message: 'Your website has a security wall (like Cloudflare) that blocked our checker. Google usually gets through, but we could not. Use the free human review below and we will check it by hand.' };
  }
  if (page.status >= 400) {
    return { status: 'http-error', url: page.url, httpStatus: page.status, message: `Your website answered with an error (${page.status}). Customers and Google may see a broken page.` };
  }
  const ctype = page.headers['content-type'] || '';
  if (ctype && !/html/i.test(ctype)) throw new UserError('That address is not a web page (it may be a PDF or image).');

  const $ = cheerio.load(page.body);
  const origin = new URL(page.url).origin;
  const robots = await fetchText(`${origin}/robots.txt`);
  let sitemapFound = /^\s*sitemap\s*:/im.test(robots.body);
  if (!sitemapFound) {
    for (const p of ['/sitemap.xml', '/sitemap_index.xml']) {
      const s = await fetchText(origin + p, 4000);
      if (s.status === 200 && /<(urlset|sitemapindex)/i.test(s.body)) { sitemapFound = true; break; }
    }
  }

  const core = [
    ...reviewResponse(page),
    ...reviewDocument($, page),
    ...reviewCrawl(robots, sitemapFound, new URL(page.url).pathname),
  ];
  const rest = reviewRestaurant($, page, profile);

  const penalty = core.reduce((s, f) => s + PENALTY[f.level], 0) +
    rest.findings.reduce((s, f) => s + PENALTY[f.level] * RESTAURANT_WEIGHT, 0);
  const score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  const order = { error: 0, warning: 1, notice: 2 };
  const byLevel = (a, b) => order[a.level] - order[b.level];

  return {
    status: 'ok',
    url: page.url,
    city: profile.name,
    checkedAt: new Date().toISOString(),
    score,
    grade: gradeFor(score),
    title: $('head title').first().text().trim() || null,
    stats: { words: rest.words, halalMentions: rest.halalMentions, restaurantSchema: rest.hasRestaurantSchema, responseMs: page.ms },
    restaurant: rest.findings.sort(byLevel),
    technical: core.sort(byLevel),
    passes: rest.passes,
    counts: ['error', 'warning', 'notice'].reduce((o, l) => ({ ...o, [l]: [...core, ...rest.findings].filter((f) => f.level === l).length }), {}),
  };
}
