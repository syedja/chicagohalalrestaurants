// OpenSEO core checks, ported to JavaScript.
//
// Based on OpenSEO by Taha Hachana (https://github.com/TahaHachana/OpenSEO),
// dual-licensed MIT / Apache-2.0. Rule codes, levels and thresholds follow
// crates/openseo-core/src/rules (title 30-60 chars, description 70-160, etc.).
// Wording is rewritten for restaurant owners, not developers.

export const TITLE_MIN = 30;
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 70;
export const DESCRIPTION_MAX = 160;

const finding = (code, level, category, heading, recommendation, detail) =>
  ({ code, level, category, heading, recommendation, detail: detail || null });

const len = (s) => [...(s || '')].length;

// $ is a loaded cheerio document; page is the fetchPage() result.
export function reviewDocument($, page) {
  const out = [];
  const url = new URL(page.url);

  // ---- Title
  const titles = $('head title');
  const title = titles.first().text().trim();
  if (!titles.length) out.push(finding('TitleMissing', 'error', 'Content', 'Your page has no title', 'Add a title. It is the blue headline people click in Google.'));
  else if (!title) out.push(finding('TitleEmpty', 'error', 'Content', 'Your page title is empty', 'Write a title like "Restaurant Name | Halal Pakistani Food in Chicago".'));
  else if (len(title) < TITLE_MIN) out.push(finding('TitleShort', 'warning', 'Content', `Title is short (${len(title)} characters)`, `Aim for ${TITLE_MIN}-${TITLE_MAX} characters and include "halal", your cuisine and your area.`, title));
  else if (len(title) > TITLE_MAX) out.push(finding('TitleLong', 'warning', 'Content', `Title is long (${len(title)} characters)`, `Google cuts titles around ${TITLE_MAX} characters. Put the most important words first.`, title));

  // ---- Meta description
  const descs = $('meta[name="description" i]');
  const desc = (descs.first().attr('content') || '').trim();
  if (!descs.length) out.push(finding('DescriptionMissing', 'warning', 'Content', 'No search snippet (meta description)', 'Add a 1-2 sentence summary. Google often shows it under your title.'));
  else if (!desc) out.push(finding('DescriptionEmpty', 'warning', 'Content', 'Search snippet is empty', 'Write a short summary mentioning halal, your best dishes and your neighborhood.'));
  else {
    if (descs.length > 1) out.push(finding('DescriptionMultiple', 'notice', 'Content', 'More than one meta description', 'Keep only one.'));
    if (len(desc) < DESCRIPTION_MIN) out.push(finding('DescriptionShort', 'notice', 'Content', `Search snippet is short (${len(desc)} characters)`, `Aim for ${DESCRIPTION_MIN}-${DESCRIPTION_MAX} characters.`, desc));
    else if (len(desc) > DESCRIPTION_MAX) out.push(finding('DescriptionLong', 'notice', 'Content', `Search snippet is long (${len(desc)} characters)`, `Google cuts it around ${DESCRIPTION_MAX} characters.`, desc));
    if (title && desc.toLowerCase() === title.toLowerCase()) out.push(finding('TitleEqDescription', 'warning', 'Content', 'Title and snippet are the same', 'Make the snippet add something new: dishes, hours, delivery.'));
  }

  // ---- H1
  const h1s = $('h1');
  const h1Texts = h1s.map((_, el) => ($(el).text().trim() || $(el).find('img[alt]').attr('alt') || '').trim()).get();
  if (!h1s.length) out.push(finding('H1Missing', 'warning', 'Content', 'No main heading (H1)', 'Add one main heading that says what you are, e.g. "Zabiha Halal Pakistani Restaurant on Devon Ave".'));
  else {
    if (h1Texts.some((t) => !t)) out.push(finding('H1Empty', 'warning', 'Content', 'A main heading (H1) is empty', 'Put real words in it.'));
    if (h1s.length > 1) out.push(finding('H1Multiple', 'notice', 'Content', `${h1s.length} main headings (H1)`, 'One clear H1 per page is easiest for Google.', h1Texts.filter(Boolean).join(' · ')));
  }

  // ---- Images
  const imgs = $('img');
  const noAlt = imgs.filter((_, el) => $(el).attr('alt') === undefined).length;
  if (noAlt) out.push(finding('AltMissing', 'warning', 'Content', `${noAlt} of ${imgs.length} photos have no description (alt text)`, 'Describe food photos, e.g. "Chicken biryani at [Name], Chicago". Google Images and screen readers use it.'));
  const noDims = imgs.filter((_, el) => !$(el).attr('width') || !$(el).attr('height')).length;
  if (noDims > 3) out.push(finding('ImageNoDimensions', 'notice', 'Performance', `${noDims} images have no set size`, 'Setting width and height stops the page from jumping while it loads.'));
  const first = imgs.first();
  if (first.length && first.attr('loading') === 'lazy') out.push(finding('LazyFirstImage', 'notice', 'Performance', 'The first image loads late', 'Do not lazy-load the top photo; it slows the first view.'));

  // ---- Indexing
  const robots = ($('meta[name="robots" i]').attr('content') || '') + ',' + (page.headers['x-robots-tag'] || '');
  if (/noindex/i.test(robots)) out.push(finding('Noindex', 'error', 'SEO', 'This page tells Google NOT to show it', 'Remove "noindex" from the page settings, or Google will hide this page.'));
  if (/nofollow/i.test(robots)) out.push(finding('Nofollow', 'warning', 'SEO', 'Google is told not to follow links on this page', 'Remove "nofollow" so Google can find your menu and other pages.'));
  const canon = $('link[rel="canonical" i]');
  if (!canon.length) out.push(finding('CanonicalMissing', 'notice', 'SEO', 'No preferred address (canonical) set', 'Most website builders add this with one setting. It prevents duplicate pages.'));
  else {
    if (canon.length > 1) out.push(finding('CanonicalMultiple', 'warning', 'SEO', 'Several preferred addresses (canonical)', 'Keep only one.'));
    try {
      const c = new URL(canon.first().attr('href'), page.url);
      if (c.protocol === 'http:' && url.protocol === 'https:') out.push(finding('CanonicalInsecure', 'warning', 'SEO', 'Preferred address uses insecure http', 'Point it to the https version.'));
      if (c.host !== url.host) out.push(finding('CanonicalElsewhere', 'warning', 'SEO', 'Preferred address points to another website', 'Google may show the other site instead of yours.', c.href));
    } catch { out.push(finding('CanonicalInvalid', 'warning', 'SEO', 'Preferred address (canonical) is broken', 'Fix the link so it is a full web address.')); }
  }

  // ---- Mobile and standards
  const vp = $('meta[name="viewport" i]').attr('content');
  if (!vp) out.push(finding('ViewportMissing', 'error', 'Standards', 'Not set up for phones', 'Most diners search on phones. Add a mobile viewport setting (any modern theme has it).'));
  else {
    if (!/width\s*=\s*device-width/i.test(vp)) out.push(finding('ViewportNotResponsive', 'warning', 'Standards', 'Phone layout may not fit the screen', 'Use width=device-width.'));
    if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/i.test(vp)) out.push(finding('ZoomDisabled', 'warning', 'Standards', 'Customers cannot zoom in on phones', 'Allow zoom so people can read the menu.'));
  }
  if (!$('html').attr('lang')) out.push(finding('LangMissing', 'notice', 'Standards', 'Page language not set', 'Add lang="en" to the page.'));
  if (!$('link[rel~="icon" i]').length) out.push(finding('FaviconMissing', 'notice', 'Standards', 'No small logo (favicon)', 'Google shows it next to your result on phones.'));
  const refresh = $('meta[http-equiv="refresh" i]').attr('content');
  if (refresh && /url=/i.test(refresh)) out.push(finding('RefreshToRedirect', 'warning', 'SEO', 'Page uses a timed redirect', 'Use a normal (301) redirect instead.'));

  // ---- Social sharing
  const og = ['og:title', 'og:description', 'og:image', 'og:url'].filter((p) => !$(`meta[property="${p}"]`).attr('content'));
  if (og.length === 4) out.push(finding('OpenGraphMissing', 'notice', 'Social', 'No preview for WhatsApp / Facebook shares', 'Add Open Graph tags so shared links show your photo and name.'));
  else if (og.length) out.push(finding('OpenGraphIncomplete', 'notice', 'Social', 'Share preview is incomplete', `Missing: ${og.join(', ')}.`));
  const ogImg = $('meta[property="og:image"]').attr('content');
  if (ogImg && !/^https?:\/\//i.test(ogImg)) out.push(finding('OpenGraphImageRelative', 'notice', 'Social', 'Share image uses a partial address', 'Use the full https:// address.'));

  // ---- Structured data validity (OpenSEO StructuredData*)
  const blocks = $('script[type="application/ld+json"]');
  if (!blocks.length) out.push(finding('StructuredDataMissing', 'notice', 'SEO', 'No structured data at all', 'See the Restaurant data check below.'));
  blocks.each((_, el) => {
    try {
      const j = JSON.parse($(el).contents().text());
      const arr = Array.isArray(j) ? j : [j];
      if (arr.some((x) => x && typeof x === 'object' && !x['@context'])) out.push(finding('StructuredDataNoContext', 'warning', 'SEO', 'Structured data is missing @context', 'Add "@context": "https://schema.org".'));
    } catch { out.push(finding('StructuredDataInvalid', 'warning', 'SEO', 'Structured data has a typo and Google cannot read it', 'Test it at search.google.com/test/rich-results and fix the error.')); }
  });

  // ---- Security / resources
  if (url.protocol !== 'https:') out.push(finding('NotHttps', 'error', 'Security', 'Website is not secure (no https)', 'Browsers warn "Not secure". Turn on the free SSL certificate at your host.'));
  else {
    const active = $('script[src^="http:"], link[rel="stylesheet"][href^="http:"], iframe[src^="http:"]').length;
    const passive = $('img[src^="http:"], video[src^="http:"], audio[src^="http:"]').length;
    if (active) out.push(finding('MixedContentActive', 'error', 'Security', `${active} files load without https`, 'Browsers block them; change the links to https.'));
    if (passive) out.push(finding('MixedContentPassive', 'warning', 'Security', `${passive} images load without https`, 'Change image links to https.'));
  }
  if ([...url.searchParams.keys()].length > 4) out.push(finding('QueryParameterCount', 'notice', 'SEO', 'Very long web address', 'Use a short, clean address.'));
  if ($('a[href]').length > 1000) out.push(finding('TooManyLinks', 'notice', 'SEO', 'Over 1,000 links on one page', 'Trim navigation and footer links.'));

  return out;
}

// HTTP response rules (OpenSEO rules/response.rs).
export function reviewResponse(page) {
  const out = [];
  if (page.chain.length > 1) out.push(finding('RedirectChain', 'warning', 'Performance', `Your address redirects ${page.chain.length} times`, 'Link straight to the final address; each hop slows phones down.', page.chain.map((c) => c.from).concat(page.url).join(' → ')));
  if (page.chain.some((c) => c.status === 302 || c.status === 307)) out.push(finding('TemporaryRedirect', 'notice', 'SEO', 'Uses a temporary redirect', 'Use a permanent (301) redirect so Google keeps your ranking.'));
  if (page.url.startsWith('https:') && !page.headers['strict-transport-security']) out.push(finding('HstsMissing', 'notice', 'Security', 'Extra https protection (HSTS) not on', 'A one-click setting at most hosts and Cloudflare.'));
  if (page.ms > 3000) out.push(finding('SlowResponse', 'warning', 'Performance', `Website took ${(page.ms / 1000).toFixed(1)}s to answer`, 'Hungry people leave slow pages. Ask your host about caching.'));
  return out;
}

// robots.txt + sitemap (OpenSEO crawl.rs, simplified to the homepage path).
export function reviewCrawl(robots, sitemapFound, pagePath) {
  const out = [];
  if (robots.status >= 500) out.push(finding('RobotsServerError', 'error', 'SEO', 'robots.txt gives a server error', 'Google may stop crawling your site until it is fixed.'));
  else if (robots.status === 0) out.push(finding('RobotsUnreachable', 'notice', 'SEO', 'Could not read robots.txt', 'Check that yoursite.com/robots.txt opens.'));
  else if (robots.status === 404) out.push(finding('RobotsMissing', 'notice', 'SEO', 'No robots.txt file', 'Optional, but it is the usual place to point Google to your sitemap.'));
  else if (robots.status === 200 && blocksGooglebot(robots.body, pagePath)) out.push(finding('RobotsBlocked', 'error', 'SEO', 'robots.txt blocks Google from this page', 'Remove the Disallow rule, or Google cannot read your page.'));
  if (!sitemapFound) out.push(finding('SitemapMissing', 'notice', 'SEO', 'No sitemap found', 'A sitemap lists your pages for Google. Most builders make one automatically.'));
  return out;
}

// Minimal robots.txt matcher: groups for googlebot, else *; longest match wins.
export function blocksGooglebot(txt, path) {
  const groups = [];
  let cur = null;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const [, k, v] = m;
    if (/^user-agent$/i.test(k)) {
      if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(v.toLowerCase());
    } else if (cur && /^(allow|disallow)$/i.test(k)) cur.rules.push({ allow: /^allow$/i.test(k), path: v });
  }
  let rules = groups.filter((g) => g.agents.some((a) => a === 'googlebot')).flatMap((g) => g.rules);
  if (!rules.length) rules = groups.filter((g) => g.agents.includes('*')).flatMap((g) => g.rules);
  let best = null;
  for (const r of rules) {
    if (!r.path) continue;
    const re = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r;
  }
  return !!best && !best.allow;
}
