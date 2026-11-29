/**
 * Adds or updates restaurants from a JSON file.
 *
 *   npm run textback:seed                                (uses textback/db/seed/restaurants.json)
 *   npm run textback:seed -- textback/db/seed/restaurants.example.json
 *
 * Each restaurant is matched by its "slug". If the slug already exists the
 * row is updated; otherwise it is added. Restaurants missing from the file
 * are left alone (to stop texting for one, set "active": false and re-run).
 *
 * Everything is checked first. If any entry has a problem, nothing is saved
 * and every problem is listed.
 */
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { connectForScript } from '../../lib/textback/db-script';
import { validateRestaurant, type RestaurantRow } from '../../lib/textback/restaurant-config';
import { maskPhone } from '../../lib/textback/phone';

async function main() {
  const file = process.argv[2] ?? path.join('textback', 'db', 'seed', 'restaurants.json');
  if (!existsSync(file)) {
    console.error(
      `Can't find ${file}.\nCopy the example first:  Copy-Item textback\\db\\seed\\restaurants.example.json textback\\db\\seed\\restaurants.json`,
    );
    process.exit(1);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    console.error(`${file} is not valid JSON: ${(err as Error).message}`);
    process.exit(1);
  }
  if (!Array.isArray(parsed)) {
    console.error(`${file} must contain a list: [ { ...restaurant... }, { ... } ]`);
    process.exit(1);
  }

  // Check every entry before touching the database.
  const rows: RestaurantRow[] = [];
  const problems: string[] = [];
  parsed.forEach((entry, i) => {
    try {
      rows.push(validateRestaurant(entry, `entry #${i + 1}`));
    } catch (err) {
      problems.push((err as Error).message);
    }
  });
  const dupes = (key: 'slug' | 'twilio_number') =>
    rows.map((r) => r[key]).filter((v, i, all) => all.indexOf(v) !== i);
  for (const s of new Set(dupes('slug'))) problems.push(`slug "${s}" appears more than once`);
  for (const n of new Set(dupes('twilio_number'))) problems.push(`twilio_number ${maskPhone(n)} appears more than once`);
  if (problems.length > 0) {
    console.error(`Nothing was saved. Fix these in ${file}:\n\n${problems.join('\n\n')}`);
    process.exit(1);
  }

  const client = await connectForScript();
  try {
    await client.query('BEGIN');
    for (const r of rows) {
      // Templates left out of the JSON: a new restaurant gets the database
      // default (see db/migrations), an existing one keeps its current text.
      const optional = ['greeting_text', 'sms_template', 'closed_message'] as const;
      const params: unknown[] = [
        r.slug, r.name, r.twilio_number, r.order_url, r.owner_name, r.owner_cell, r.messaging_service_sid,
        JSON.stringify(r.hours_json), r.dedupe_hours, r.voicemail_enabled,
        r.landline_check_enabled, r.active,
      ];
      const values = params.map((_, i) => `$${i + 1}`);
      const sets = [
        'name', 'twilio_number', 'order_url', 'owner_name', 'owner_cell', 'messaging_service_sid', 'hours_json',
        'dedupe_hours', 'voicemail_enabled', 'landline_check_enabled', 'active',
      ];
      for (const col of optional) {
        const v = r[col];
        if (v === undefined) {
          values.push('DEFAULT');
        } else {
          params.push(v);
          values.push(`$${params.length}`);
          sets.push(col);
        }
      }
      // (xmax = 0) is a standard Postgres trick: true when the row was
      // newly inserted, false when an existing row was updated.
      const { rows: [result] } = await client.query<{ inserted: boolean }>(
        `INSERT INTO textback.restaurants
           (slug, name, twilio_number, order_url, owner_name, owner_cell, messaging_service_sid, hours_json,
            dedupe_hours, voicemail_enabled, landline_check_enabled, active,
            ${optional.join(', ')})
         VALUES (${values.join(', ')})
         ON CONFLICT (slug) DO UPDATE SET
           ${sets.map((c) => `${c} = EXCLUDED.${c}`).join(', ')},
           updated_at = now()
         RETURNING (xmax = 0) AS inserted`,
        params,
      );
      console.log(
        `${result.inserted ? 'added  ' : 'updated'} ${r.slug.padEnd(28)} Twilio ${maskPhone(r.twilio_number)}  ` +
          `owner ${maskPhone(r.owner_cell)}${r.active ? '' : '  (inactive)'}`,
      );
    }
    await client.query('COMMIT');
    console.log(`Done: ${rows.length} restaurant(s) saved.`);
  } catch (err) {
    await client.query('ROLLBACK');
    const msg = (err as Error).message;
    console.error(
      msg.includes('restaurants_twilio_number_key')
        ? 'Nothing was saved: one of these Twilio numbers already belongs to a different restaurant (different slug) in the database.'
        : `Nothing was saved: ${msg}`,
    );
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
