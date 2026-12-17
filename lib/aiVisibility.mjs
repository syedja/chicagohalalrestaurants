// Shared helpers for the AI Visibility check (batch script + /api/grade).
// Scoring follows the AI Visibility Tracker: mentions, share of voice and position.
// The tracker's citation part is left out because listings have no website field,
// and its weights (40/20/15) are scaled to 100.

export function norm(s) {
  return ` ${(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
}

// Generic phrases that are also restaurant names; never count them as a mention.
const GENERIC = new Set(['halal food', 'fattoush', 'halal inn', 'curry kitchen', 'hyderabad house', 'italian express', 'tandoori', 'turkish doner']);

export function aliases(r) {
  const out = new Set();
  const add = (s) => { const n = norm(s).trim(); if (n.length >= 5 && !GENERIC.has(n)) out.add(n); };
  add(r.name);
  const base = r.name.split(/\s[-|–]\s|,|\|/)[0];
  add(base);
  add(base.replace(/\s+restaurant$/i, ''));
  return [...out];
}

export function findMentions(text, list) {
  const t = norm(text);
  const occ = [];
  list.forEach((r, idx) => {
    for (const a of aliases(r)) {
      for (let i = t.indexOf(` ${a} `); i >= 0; i = t.indexOf(` ${a} `, i + 1)) occ.push({ idx, at: i, end: i + a.length });
    }
  });
  // A short name inside a longer, different restaurant name ("Bundoo Khan" in
  // "Bundoo Khan Express Grill") is not a mention of the short one.
  const kept = occ.filter((o) => !occ.some((p) => p.idx !== o.idx && p.at <= o.at && p.end >= o.end && p.end - p.at > o.end - o.at));
  const first = new Map();
  for (const o of kept) if (!first.has(o.idx) || o.at < first.get(o.idx)) first.set(o.idx, o.at);
  return [...first].sort((a, b) => a[1] - b[1]).map(([idx]) => idx);
}

export const restaurantKey = (r) => norm(`${r.name} ${r.address}`).trim().replace(/ /g, '-').slice(0, 90);

const positionScore = (pos) => (pos == null ? 0 : Math.max(0, 100 - (pos - 1) * 25));

export function grade(score) {
  for (const [cut, g, label] of [[80, 'A', 'Leader'], [65, 'B', 'Strong'], [50, 'C', 'Moderate'], [35, 'D', 'Weak']]) {
    if (score >= cut) return { letter: g, label };
  }
  return { letter: 'F', label: 'Nearly invisible' };
}

// Returns null when there is no batch data yet, so the page shows nothing instead of a guess.
export function scoreRestaurant(r, aiv, all) {
  if (!aiv?.questions?.length) return null;
  const me = restaurantKey(r);
  const relevant = aiv.questions.filter((q) =>
    (q.area == null) || (q.area === r.neighborhood && (q.cuisine == null || q.cuisine === r.cuisine)));
  if (!relevant.length) return null;

  const nameOf = new Map(all.map((x) => [restaurantKey(x), x.name.split(/\s[-|–]\s/)[0].trim()]));
  const brand = (n) => norm(n).trim();
  const myBrand = brand(r.name.split(/\s[-|–]\s/)[0]);
  let named = 0, totalMentions = 0;
  const positions = [];
  const rivals = new Map();
  const missed = [];
  for (const q of relevant) {
    totalMentions += q.named.length;
    const i = q.named.indexOf(me);
    if (i >= 0) { named++; positions.push(i + 1); }
    else {
      // Branches of one chain count once, and never against the chain itself.
      const others = [...new Set(q.named.map((k) => nameOf.get(k)).filter((n) => n && brand(n) !== myBrand))];
      if (others.length) missed.push({ q: q.q, instead: others.slice(0, 3) });
      others.forEach((n) => rivals.set(n, (rivals.get(n) || 0) + 1));
    }
  }
  const mentionRate = (named / relevant.length) * 100;
  const shareOfVoice = totalMentions ? (named / totalMentions) * 100 : 0;
  const avgPosition = positions.length ? positions.reduce((a, b) => a + b, 0) / positions.length : null;
  const score = Math.round(0.53 * mentionRate + 0.27 * shareOfVoice + 0.20 * positionScore(avgPosition));
  const topRivals = [...rivals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([name, n]) => ({ name, count: n }));

  return {
    generatedAt: aiv.generatedAt,
    engine: aiv.engine,
    asked: relevant.length,
    named,
    mentionRate: Math.round(mentionRate),
    shareOfVoice: Math.round(shareOfVoice),
    avgPosition: avgPosition == null ? null : Math.round(avgPosition * 10) / 10,
    score,
    grade: grade(score),
    topRivals,
    missed: missed.slice(0, 4),
    siteCitedIn: relevant.filter((q) => q.siteCited).length,
  };
}
