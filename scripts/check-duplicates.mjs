// Lists duplicate restaurants in app/data/restaurants.json.
// Usage: node scripts/check-duplicates.mjs   (exit code 1 when duplicates exist)
import fs from 'fs';
import { dedupeKey } from './dedupe.mjs';

const data = JSON.parse(fs.readFileSync('app/data/restaurants.json', 'utf8'));
const groups = new Map();
for (const r of data) {
  const k = dedupeKey(r);
  groups.set(k, [...(groups.get(k) || []), r]);
}
const dups = [...groups.values()].filter((g) => g.length > 1);
if (!dups.length) console.log(`No duplicates in ${data.length} restaurants.`);
for (const g of dups) console.log('DUPLICATE:', g.map((r) => `${r.name} | ${r.address}`).join('  <>  '));
process.exitCode = dups.length ? 1 : 0;
