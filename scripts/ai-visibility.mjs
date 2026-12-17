// AI Visibility batch: asks ChatGPT (with web search) the questions halal diners ask,
// then records which listed restaurants each answer names, and in what order.
// Output: app/data/ai-visibility.json (used by /grade). Run monthly:
//   OPENAI_API_KEY=... node scripts/ai-visibility.mjs [--limit N] [--dry]
// Method adapted from the AI Visibility Tracker (track.py / report.py).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findMentions as findIn, restaurantKey } from '../lib/aiVisibility.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'app/data/restaurants.json');
const OUT = path.join(ROOT, 'app/data/ai-visibility.json');
const RAW_DIR = process.env.AIV_RAW_DIR || path.join(ROOT, '.ai-visibility-raw');
const MODEL = process.env.AIV_MODEL || 'gpt-5.4-mini';
const SITE = 'chicagohalalrestaurants.com';

const args = process.argv.slice(2);
const LIMIT = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : Infinity;
const DRY = args.includes('--dry');

const restaurants = JSON.parse(fs.readFileSync(DATA, 'utf8'));

export const AREA_LABEL = {
  'devon-ave': 'Devon Avenue, Chicago',
  chicago: 'Chicago',
  schaumburg: 'Schaumburg, IL',
  bridgeview: 'Bridgeview, IL',
  skokie: 'Skokie, IL',
  'oak-lawn': 'Oak Lawn, IL',
  naperville: 'Naperville, IL',
  evanston: 'Evanston, IL',
  'logan-square': 'Logan Square, Chicago',
  'hyde-park': 'Hyde Park, Chicago',
  'orland-park': 'Orland Park, IL',
  lombard: 'Lombard, IL',
  'glendale-heights': 'Glendale Heights, IL',
};
const CUISINE_LABEL = (c) => ({ 'fried-chicken': 'fried chicken', 'middle-eastern': 'Middle Eastern' }[c]
  || c.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '));

function buildQuestions() {
  const qs = [];
  const combos = new Map();
  for (const r of restaurants) {
    const k = `${r.cuisine}|${r.neighborhood}`;
    combos.set(k, (combos.get(k) || 0) + 1);
  }
  for (const k of combos.keys()) {
    const [cuisine, area] = k.split('|');
    const where = AREA_LABEL[area] || area;
    qs.push({ id: `c:${k}`, cuisine, area, q: `What are the best halal ${CUISINE_LABEL(cuisine)} restaurants ${area === 'devon-ave' ? 'on' : 'in'} ${where}?` });
  }
  for (const area of Object.keys(AREA_LABEL)) {
    qs.push({ id: `a:${area}`, cuisine: null, area, q: `Where can I find good halal food ${area === 'devon-ave' ? 'on' : 'in'} ${AREA_LABEL[area]}?` });
  }
  [
    'What are the best halal restaurants in Chicago?',
    'Where can I find zabiha halal restaurants in Chicagoland?',
    'Best halal restaurants in the Chicago suburbs?',
    'Halal restaurants near me in Chicago that are good for families?',
    'Where can I get late night halal food in Chicago?',
    'Best halal burgers and fried chicken in Chicago?',
  ].forEach((q, i) => qs.push({ id: `g:${i}`, cuisine: null, area: null, q }));
  return qs;
}

async function ask(q) {
  const body = {
    model: MODEL,
    input: q,
    tools: [{ type: 'web_search', user_location: { type: 'approximate', country: 'US', region: 'Illinois', city: 'Chicago' } }],
    include: ['web_search_call.action.sources'],
    reasoning: { effort: 'low' },
  };
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) return res.json();
    const msg = await res.text();
    if (res.status === 400 && /reasoning/i.test(msg) && body.reasoning) { delete body.reasoning; continue; }
    if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 4000 * (attempt + 1))); continue; }
    throw new Error(`OpenAI ${res.status}: ${msg.slice(0, 300)}`);
  }
  throw new Error('OpenAI: too many retries');
}

function parse(resp) {
  let text = '';
  const urls = new Set();
  for (const item of resp.output || []) {
    if (item.type === 'web_search_call') {
      for (const s of item.action?.sources || []) if (s.url) urls.add(s.url);
    } else if (item.type === 'message') {
      for (const p of item.content || []) {
        if (p.type === 'output_text') {
          text += `${p.text}\n`;
          for (const a of p.annotations || []) if (a.type === 'url_citation' && a.url) urls.add(a.url);
        }
      }
    }
  }
  const domains = [...new Set([...urls].map((u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } }).filter(Boolean))];
  return { text, domains, usage: resp.usage || {} };
}

const findMentions = (text) => findIn(text, restaurants);

// --questions FILE: write the question list as JSON (for answering with another assistant).
// --import DIR: read answers from DIR/*.json ([{id, answer, sources:[url]}]) instead of calling OpenAI.
//   Label the engine with AIV_ENGINE (default "Claude with web search").
function importAnswers(dir, questions) {
  const answers = new Map();
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    for (const a of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) answers.set(a.id, a);
  }
  const results = [];
  for (const q of questions) {
    const a = answers.get(q.id);
    if (!a || !a.answer) { console.log(`MISSING · ${q.id} · ${q.q}`); continue; }
    const domains = [...new Set((a.sources || []).map((u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } }).filter(Boolean))];
    const named = findMentions(a.answer).map((idx) => restaurantKey(restaurants[idx]));
    results.push({ ...q, named, siteCited: domains.some((d) => d.endsWith(SITE)), sources: domains.slice(0, 12) });
    console.log(`${named.length} named · ${q.q}`);
  }
  return results;
}

async function main() {
  const questions = buildQuestions().slice(0, LIMIT);
  if (args.includes('--questions')) {
    fs.writeFileSync(args[args.indexOf('--questions') + 1], JSON.stringify(questions.map(({ id, q }) => ({ id, q })), null, 1));
    console.log(`Wrote ${questions.length} questions`);
    return;
  }
  if (args.includes('--import')) {
    const results = importAnswers(args[args.indexOf('--import') + 1], questions);
    if (!results.length) throw new Error('No answers found; keeping the old file.');
    const out = {
      generatedAt: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }),
      engine: process.env.AIV_ENGINE || 'Claude with web search',
      questionCount: results.length,
      questions: results,
    };
    fs.writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
    console.log(`Saved ${results.length} of ${questions.length} answers.`);
    return;
  }
  console.log(`${questions.length} questions, model ${MODEL}`);
  if (DRY) { questions.forEach((q) => console.log(q.q)); return; }
  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not set');
  fs.mkdirSync(RAW_DIR, { recursive: true });

  const results = [];
  let inTok = 0, outTok = 0, failed = 0;
  for (const [i, q] of questions.entries()) {
    try {
      const { text, domains, usage } = parse(await ask(q.q));
      inTok += usage.input_tokens || 0; outTok += usage.output_tokens || 0;
      const named = findMentions(text).map((idx) => restaurantKey(restaurants[idx]));
      results.push({ ...q, named, siteCited: domains.some((d) => d.endsWith(SITE)), sources: domains.slice(0, 12) });
      fs.writeFileSync(path.join(RAW_DIR, `${q.id.replace(/[^a-z0-9-]/gi, '_')}.txt`), `${q.q}\n\n${text}\n\nSources:\n${domains.join('\n')}`);
      console.log(`${i + 1}/${questions.length} ${named.length} named · ${q.q}`);
    } catch (e) {
      failed++;
      console.log(`${i + 1}/${questions.length} FAILED · ${q.q} · ${e.message}`);
    }
  }
  if (!results.length) throw new Error('No answers collected; keeping the old file.');
  const out = {
    generatedAt: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }),
    engine: `ChatGPT (${MODEL}) with web search`,
    questionCount: results.length,
    questions: results,
  };
  fs.writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`Saved ${results.length} answers (${failed} failed). Tokens in ${inTok}, out ${outTok}.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}