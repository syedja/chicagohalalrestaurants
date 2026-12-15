// OpenSEO for Restaurants: checks that matter for local halal restaurants.
// City-agnostic: pass a city profile so the same module rolls out beyond Chicago.

export const CITY_PROFILES = {
  chicago: {
    name: 'Chicago',
    // Words that prove local relevance (city, suburbs, well-known halal areas).
    localTerms: ['chicago', 'devon', 'west ridge', 'rogers park', 'bridgeview', 'oak lawn', 'lombard', 'glendale heights',
      'schaumburg', 'naperville', 'skokie', 'niles', 'evanston', 'chicagoland', 'downers grove', 'villa park', 'addison',
      'orland park', 'hickory hills', 'palos', 'des plaines', 'morton grove', 'aurora', 'elgin', 'carol stream'],
    certifiers: ['hms', 'hfsaa', 'ifanca', 'isna', 'halal monitoring', 'halal food standards alliance'],
    sampleSearch: 'halal restaurant near me Chicago',
  },
};

// Gambling / pharma spam often injected into hacked WordPress sites.
const SPAM = /\b(togel|slot gacor|slot online|situs slot|judi online|bandar (togel|bola)|paito|maxwin|sbobet|viagra|cialis|casino online|replica watches|pay ?day loans?)\b/i;

const RESTAURANT_TYPES = ['restaurant', 'foodestablishment', 'fastfoodrestaurant', 'cafeorcoffeeshop', 'bakery', 'barorpub', 'icecreamshop'];

function flattenLd($) {
  const nodes = [];
  const walk = (x) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach(walk);
    nodes.push(x);
    if (x['@graph']) walk(x['@graph']);
  };
  $('script[type="application/ld+json"]').each((_, el) => { try { walk(JSON.parse($(el).contents().text())); } catch { /* reported by core rules */ } });
  return nodes;
}

const typesOf = (n) => [].concat(n['@type'] || []).map((t) => String(t).toLowerCase());

const finding = (code, level, heading, recommendation, detail) =>
  ({ code, level, category: 'Restaurant', heading, recommendation, detail: detail || null });

export function reviewRestaurant($, page, profile = CITY_PROFILES.chicago) {
  const out = [];
  const passes = [];
  const pass = (label) => passes.push(label);

  const title = $('head title').first().text();
  const h1 = $('h1').text();
  const desc = $('meta[name="description" i]').attr('content') || '';
  const bodyText = $('body').clone().find('script,style,noscript,template,svg').remove().end().text().replace(/\s+/g, ' ');
  const lower = bodyText.toLowerCase();
  const top = `${title} ${h1} ${desc}`.toLowerCase();

  // 1. Halal said clearly
  const halalCount = (lower.match(/\b(halal|zabiha|zabihah|dhabiha)\b/g) || []).length;
  if (!halalCount) out.push(finding('HalalMissing', 'error', 'Your website never says "halal"', 'Most diners search "halal near me". Say "Zabiha halal" in your title, main heading and menu.'));
  else if (!/\b(halal|zabiha|zabihah|dhabiha)\b/.test(top)) out.push(finding('HalalNotProminent', 'warning', '"Halal" is on the page but not in your title or heading', 'Move it up: e.g. title "Name | Zabiha Halal Indian Food in Chicago".', `Mentioned ${halalCount} time(s) in the page text`));
  else pass(`Says "halal" where Google looks (${halalCount} mentions)`);

  // 2. Certification
  const cert = profile.certifiers.find((c) => new RegExp(`\\b${c}\\b`, 'i').test(lower));
  if (cert) pass(`Mentions halal certification (${cert.toUpperCase()})`);
  else if (halalCount) out.push(finding('CertificationMissing', 'notice', 'No halal certifier mentioned', 'If you are certified, name it (HMS, HFSAA, IFANCA) and show the badge. It builds trust fast.'));

  // 3. Restaurant structured data
  const nodes = flattenLd($);
  const rest = nodes.find((n) => typesOf(n).some((t) => RESTAURANT_TYPES.includes(t)));
  if (!rest) out.push(finding('RestaurantSchemaMissing', 'error', 'Google is not told you are a restaurant', 'Add "Restaurant" structured data (address, phone, hours, cuisine, menu). Most SEO plugins have a Local/Restaurant option.'));
  else {
    const miss = ['address', 'telephone', 'openingHoursSpecification|openingHours', 'servesCuisine', 'hasMenu|menu', 'priceRange', 'image']
      .filter((k) => !k.split('|').some((x) => rest[x]));
    if (miss.length) out.push(finding('RestaurantSchemaIncomplete', 'warning', 'Restaurant data is missing details', `Add: ${miss.map((m) => m.split('|')[0]).join(', ')}.`));
    else pass('Complete Restaurant data for Google');
    if (!/halal/i.test(JSON.stringify(rest.servesCuisine || '') + JSON.stringify(rest.description || ''))) out.push(finding('SchemaHalalMissing', 'notice', 'Restaurant data does not mention halal', 'Add "Halal" to servesCuisine.'));
  }

  // 4. Phone, tap-to-call
  const tel = $('a[href^="tel:"]').length;
  const phoneText = bodyText.match(/\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/);
  if (tel) pass('Tap-to-call phone link');
  else if (phoneText) out.push(finding('PhoneNotClickable', 'warning', 'Phone number is not tap-to-call', 'Make it a tel: link so phone users can call in one tap.', phoneText[0]));
  else out.push(finding('PhoneMissing', 'error', 'No phone number on the page', 'Show your phone number, the same one as on Google Maps.'));

  // 5. Address + local words
  const hasAddress = /\b\d{2,6}\s+[NSEW]?\.?\s*[A-Za-z0-9 .]+\b(ave|avenue|st|street|rd|road|blvd|dr|drive|ln|lane|pkwy|hwy|ct|way)\b/i.test(bodyText) || !!rest?.address;
  if (hasAddress) pass('Street address on the page');
  else out.push(finding('AddressMissing', 'error', 'No street address found', 'Put your full address in the footer, matching Google Maps exactly.'));
  const local = profile.localTerms.filter((t) => lower.includes(t));
  if (local.length) pass(`Mentions your area (${local.slice(0, 3).join(', ')})`);
  else out.push(finding('LocalTermsMissing', 'warning', `Page never mentions ${profile.name} or your neighborhood`, `Mention your city and neighborhood so you show up for "${profile.sampleSearch}".`));

  // 6. Menu, ordering, maps
  const links = $('a[href]').map((_, a) => `${$(a).attr('href')} ${$(a).text()}`.toLowerCase()).get();
  if (links.some((l) => /menu/.test(l)) || /\bmenu\b/.test(lower)) pass('Menu is linked');
  else out.push(finding('MenuMissing', 'warning', 'No menu link found', 'Add a "Menu" page in HTML text (not only a PDF or photo) so Google can read dish names.'));
  if (links.some((l) => /(order|doordash|ubereats|uber eats|grubhub|toasttab|clover|square\.site|chownow|slice)/.test(l))) pass('Online ordering link');
  else out.push(finding('OrderingMissing', 'notice', 'No online ordering link', 'Link to your ordering page (your own or DoorDash/Uber Eats).'));
  if ($('iframe[src*="google.com/maps"], a[href*="google.com/maps"], a[href*="maps.app.goo.gl"], a[href*="goo.gl/maps"]').length) pass('Google Maps link or map');
  else out.push(finding('MapsMissing', 'notice', 'No Google Maps link', 'Add a "Get directions" link to your Google Maps listing.'));

  // 7. Hacked-site spam
  const spam = (page.body.match(new RegExp(SPAM.source, 'gi')) || []).map((s) => s.toLowerCase());
  if (spam.length) out.push(finding('SpamDetected', 'error', 'Possible hack: gambling or spam words found in your page code', 'Ask your web person to scan the site now and change all passwords. Then check Google Search Console > Security issues.', [...new Set(spam)].slice(0, 5).join(', ')));
  else pass('No spam words found in the page code');

  // 8. Thin content
  const words = bodyText.split(' ').filter(Boolean).length;
  if (words < 250) out.push(finding('ThinContent', 'warning', `Very little text (${words} words)`, 'Add a short story, your halal promise, signature dishes, parking tips and catering. 300+ words helps Google understand you.'));

  return { findings: out, passes, words, halalMentions: halalCount, hasRestaurantSchema: !!rest };
}
