// Safe page fetcher for the OpenSEO checker.
// Only public http(s) hosts, manual redirects (each hop re-checked),
// a time limit and a size limit, so the tool can't be used to reach
// private networks or tie up the server.
import dns from 'node:dns/promises';
import net from 'node:net';

const UA = 'Mozilla/5.0 (compatible; ChicagoHalalRestaurantsSEO/1.0; +https://www.chicagohalalrestaurants.com/seo)';
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 5;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}

export async function assertPublicUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new UserError('That does not look like a web address.'); }
  if (!/^https?:$/.test(url.protocol)) throw new UserError('Only http and https addresses can be checked.');
  if (url.username || url.password) throw new UserError('Addresses with a login inside them are not allowed.');
  if (url.port && !['80', '443'].includes(url.port)) throw new UserError('Only standard web ports can be checked.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new UserError('Only public websites can be checked.');
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new UserError(`We could not find the website "${host}". Check the spelling.`);
  if (addrs.some((a) => isPrivateIp(a.address))) throw new UserError('Only public websites can be checked.');
  return url;
}

export class UserError extends Error {}

async function readLimited(res) {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BYTES) { reader.cancel().catch(() => {}); break; }
    chunks.push(value);
  }
  return new TextDecoder('utf-8').decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
}

// Fetches a URL following redirects by hand. Returns the final response
// details plus the redirect chain (OpenSEO's redirect rules use it).
export async function fetchPage(raw, { timeoutMs = 12000 } = {}) {
  let url = await assertPublicUrl(raw);
  const chain = [];
  const started = Date.now();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), Math.max(1000, timeoutMs - (Date.now() - started)));
    let res;
    try {
      res = await fetch(url, {
        redirect: 'manual', signal: ctrl.signal,
        headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': 'en-US,en;q=0.9' },
      });
    } catch (e) {
      clearTimeout(t);
      throw new UserError(e.name === 'AbortError' ? 'The website took too long to answer.' : 'We could not connect to that website.');
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      clearTimeout(t);
      const next = new URL(res.headers.get('location'), url);
      chain.push({ from: url.href, to: next.href, status: res.status });
      url = await assertPublicUrl(next.href);
      continue;
    }
    const body = await readLimited(res).finally(() => clearTimeout(t));
    return {
      url: url.href, status: res.status, headers: Object.fromEntries(res.headers), body, chain,
      ms: Date.now() - started,
    };
  }
  throw new UserError('The website redirects too many times.');
}

// Small helper for robots.txt and sitemaps: never throws.
export async function fetchText(raw, timeoutMs = 6000) {
  try {
    const r = await fetchPage(raw, { timeoutMs });
    return { status: r.status, body: r.body, url: r.url };
  } catch {
    return { status: 0, body: '', url: raw };
  }
}

// Bot walls (Cloudflare, etc.) return a challenge page instead of the site.
export function looksLikeBotWall(page) {
  const b = page.body.slice(0, 20000);
  return (page.status === 403 || page.status === 503 || page.status === 429) &&
    /(Just a moment|cf-chl|challenge-platform|captcha|Attention Required)/i.test(b);
}
