/**
 * Points the demo number at a restaurant, so the demo greeting and text use
 * that restaurant's name and links. Run it right before a demo.
 *
 *   npm run textback:set-demo -- "Sabri Nihari" sabri-nihari https://order.example.com/sabri
 *
 * The very first time, also give your demo Twilio number:
 *
 *   npm run textback:set-demo -- "Sabri Nihari" sabri-nihari https://order.example.com/sabri +13125550199
 *
 * The demo only answers calls while DEMO_MODE=true is set on Vercel.
 * Changing the name/links here takes effect on the next call: no redeploy.
 */
import { connectForScript } from '../../lib/textback/db-script';
import { maskPhone, toE164 } from '../../lib/textback/phone';
import { listingUrl, renderTemplate, countSegments } from '../../lib/textback/templates';

async function main() {
  const [name, slug, orderUrl, numberArg] = process.argv.slice(2);
  if (!name || !slug || !orderUrl) {
    console.error(
      'Usage:  npm run textback:set-demo -- "Restaurant Name" restaurant-slug https://order-link [+1DemoTwilioNumber]',
    );
    process.exit(1);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    console.error(`The slug must be lowercase letters, numbers and dashes, like sabri-nihari (got "${slug}")`);
    process.exit(1);
  }
  if (!/^https?:\/\/\S+$/.test(orderUrl)) {
    console.error(`The order link must start with https:// (got "${orderUrl}")`);
    process.exit(1);
  }
  const twilioNumber = numberArg ? toE164(numberArg) : null;
  if (numberArg && !twilioNumber) {
    console.error(`"${numberArg}" is not a valid phone number`);
    process.exit(1);
  }

  const client = await connectForScript();
  try {
    const existing = await client.query<{ id: string; twilio_number: string }>(
      'SELECT id, twilio_number FROM textback.restaurants WHERE is_demo',
    );
    const slugTaken = await client.query(
      'SELECT 1 FROM textback.restaurants WHERE slug = $1 AND NOT is_demo',
      [slug],
    );
    if (slugTaken.rowCount) {
      console.error(`"${slug}" is already a real (non-demo) restaurant in the database. Use a slightly different slug for the demo.`);
      process.exitCode = 1;
      return;
    }

    let row;
    if (existing.rowCount) {
      ({ rows: [row] } = await client.query(
        `UPDATE textback.restaurants
            SET name = $1, slug = $2, order_url = $3,
                twilio_number = COALESCE($4, twilio_number),
                active = true, updated_at = now()
          WHERE is_demo
          RETURNING *`,
        [name, slug, orderUrl, twilioNumber],
      ));
    } else {
      if (!twilioNumber) {
        console.error(
          'No demo restaurant exists yet. Add your demo Twilio number at the end the first time, e.g.\n' +
            `  npm run textback:set-demo -- "${name}" ${slug} ${orderUrl} +13125550199`,
        );
        process.exitCode = 1;
        return;
      }
      ({ rows: [row] } = await client.query(
        `INSERT INTO textback.restaurants (slug, name, twilio_number, order_url, is_demo)
         VALUES ($1, $2, $3, $4, true)
         RETURNING *`,
        [slug, name, twilioNumber, orderUrl],
      ));
    }

    const text = renderTemplate(row.sms_template, row);
    const seg = countSegments(text);
    console.log(`Demo is now set to "${row.name}" on demo number ${maskPhone(row.twilio_number)}.`);
    console.log(`Listing link: ${listingUrl(row.slug)}`);
    console.log(`\nThe caller will hear:\n  ${renderTemplate(row.greeting_text, row)}`);
    console.log(`\nThe caller will get this text (${seg.units} characters, ${seg.segments} segment(s), ${seg.encoding}):\n  ${text}`);
    if (process.env.DEMO_MODE?.trim().toLowerCase() !== 'true') {
      console.log('\nReminder: the demo number only answers while DEMO_MODE=true is set on Vercel (Settings > Environment Variables).');
    }
  } catch (err) {
    const msg = (err as Error).message;
    console.error(
      msg.includes('restaurants_twilio_number_key')
        ? 'That Twilio number already belongs to a real restaurant. Use a separate number for demos.'
        : `Nothing was changed: ${msg}`,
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
