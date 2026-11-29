# Missed-Call Text-Back (ChicagoHalalRestaurants.com)

> **Work in progress.** Done so far: step (a) database and step (b) the voice webhook and
> text-back in demo mode. Replies, delivery status and voicemail (c), the monthly report (d),
> and the full guide with compliance and costs (e) come next.

When a customer calls a restaurant and nobody answers, the restaurant's phone forwards the call
to a Twilio number. Twilio asks this website what to do. The site plays a short greeting, hangs
up, and texts the caller the restaurant's menu/order link and its ChicagoHalalRestaurants.com page.

## Where the code is

The text-back service is part of the website's code (same Vercel project, same database), kept
apart from the site's own files:

```
app/api/voice/incoming/route.ts   The webhook Twilio calls for every forwarded call
lib/textback/                     All text-back logic
  missed-call.ts                  Greeting, logging, and the checks before texting
  caller.ts                       Blocked/anonymous caller detection, dedupe window
  hours.ts                        "Is the restaurant open?" and the {hours} text
  templates.ts                    Filling in {Restaurant} etc., and SMS segment counting
  twilio.ts                       Twilio client and webhook signature checking
  restaurant.ts                   Finding the restaurant for a Twilio number; DEMO_MODE
  db.ts / db-script.ts            Database connections (website / laptop scripts)
  phone.ts                        Phone number cleanup (E.164) and masking for logs
  restaurant-config.ts            Checks each restaurant entry in the seed file
textback/
  db/migrations/                  SQL that creates the tables
  db/seed/restaurants.example.json  Example restaurants (made-up numbers)
  scripts/                        migrate, seed, set-demo
  tests/                          Unit tests
  .env.example                    Every setting, explained
```

All tables live in a separate Postgres **schema** named `textback` (`textback.restaurants`,
`textback.call_events`, ...), so they can never clash with the website's own tables.

Phone numbers are stored in full only in the database. Logs show only the last 4 digits.

## Commands (PowerShell, from the repository folder)

You need Node.js 20.12 or newer (`node -v`). The scripts read settings from `.env.local` in the
repository folder.

```powershell
npm install
npm run textback:test        # unit tests
npm run textback:migrate     # creates/updates the tables (safe to run again)
npm run textback:seed        # adds/updates restaurants from textback\db\seed\restaurants.json
npm run textback:set-demo -- "Restaurant Name" restaurant-slug https://order-link
```

## Test a live call (after step b)

### What you need first, and one problem to know about

**A Twilio trial account probably won't work for this demo.** Twilio's current trial page
(https://www.twilio.com/docs/usage/trials, updated Nov 13, 2026) says trial accounts can text and
call only verified numbers (up to 5), and that "custom SMS bodies are not supported" on trial:
only pre-defined templates. Our text has the restaurant's name and links in it, so it is a custom
body. Twilio's older help article also says trial texts begin with "Sent from a Twilio Trial
account" and calls play a short trial message first. You may want to confirm with Twilio support,
but plan on **upgrading the account** (adding a payment method) before demos.

**US texting also needs registration.** Texts from a regular US (10-digit) number need A2P 10DLC
registration, and toll-free numbers need toll-free verification. As far as I know, Twilio now
blocks unregistered US traffic, but I haven't confirmed that against this month's docs yet. This is
covered properly in step (e). Until it's done, the greeting will work and the text may not
arrive.

### Steps

1. **Twilio: buy a number** (Console > Phone Numbers > Buy a number, with Voice and SMS). This is
   your demo number.
2. **Twilio: create a Messaging Service** (Console > Messaging > Services > Create). Add the
   demo number to its **Sender Pool**. Copy its SID (starts with `MG`). Leave "Incoming messages"
   on the default, "Defer to sender's webhook".
3. **Twilio: point the number at the website.** Console > Phone Numbers > Manage > Active
   numbers > your number > Voice configuration > "A call comes in": **Webhook**,
   `https://www.chicagohalalrestaurants.com/api/voice/incoming`, **HTTP POST**. Save.
   Use `www.` exactly: the site redirects the non-www address, and the signature check needs the
   exact URL.
4. **Vercel: add settings** (Project > Settings > Environment Variables, Production):
   `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID`,
   `PUBLIC_BASE_URL` = `https://www.chicagohalalrestaurants.com`, `DEMO_MODE` = `true`.
   `DATABASE_URL` is already there for the website. Then **redeploy** (Deployments > latest >
   Redeploy): new settings only apply to new deployments.
5. **Laptop: create the tables in the live database.** Put the same `DATABASE_URL` in
   `.env.local` (copy it from Vercel), then:
   ```powershell
   npm install
   npm run textback:migrate
   npm run textback:set-demo -- "Sabri Nihari" sabri-nihari https://order.example.com/sabri +1XXXXXXXXXX
   ```
   Use your demo number in place of `+1XXXXXXXXXX` (only needed the first time). This only adds
   the `textback` schema. It doesn't change any of the website's tables.
6. **Call the demo number from your cell.** You should hear the greeting with the restaurant
   name, then the call hangs up, then the text arrives.
7. **Check what happened.** In the Neon console's SQL Editor:
   ```sql
   SELECT received_at, outcome, error_detail, message_sid
     FROM textback.call_events ORDER BY id DESC LIMIT 5;
   ```
   `texted` means Twilio accepted the text. `error` shows the reason in `error_detail`.
   Twilio Console > Monitor > Logs > Messaging shows whether it was delivered.
   Vercel > Logs shows lines starting with `[textback]`.

Calling again from the same phone works for the demo restaurant: the 12-hour "don't text twice"
rule is switched off for the demo record only.

## How a call is handled

1. Twilio POSTs to `/api/voice/incoming`. The Twilio signature is checked. Fake requests get 403.
2. The restaurant is found by the Twilio number that was called (`To`). The demo record only
   counts while `DEMO_MODE=true`.
3. The call is logged in `textback.call_events`. A repeated webhook for the same call is ignored.
4. The greeting is spoken, and the call hangs up. Twilio allows at most 15 seconds for this
   response ([Twilio docs](https://www.twilio.com/docs/usage/webhooks/webhooks-connection-overrides)),
   so the text is sent **after** the response, using Next.js `after()`.
5. Before texting: no text if caller ID is blocked/missing or the number isn't US/Canada. No text
   if the number is in `textback.opt_outs`. No text if it was already texted within `dedupe_hours`.
   Optionally, no text for landlines (`landline_check_enabled`, off by default; Twilio lists Line
   Type Intelligence at $0.008 per lookup on its
   [pricing page](https://www.twilio.com/en-us/user-authentication-identity/pricing/lookup),
   "current as of October 2026", so please check it).
6. The text uses `closed_message` when the call comes in outside `hours_json`. Otherwise it uses
   `sms_template`. It's sent from the restaurant's own Twilio number through the Messaging Service.
   If Twilio says the person replied STOP before (error 21610), they're added to `opt_outs`.

## Database setup details (step a)

Prefer clicking? You can paste `textback\db\migrations\001_initial_schema.sql` into the Neon
console's **SQL Editor** instead of `npm run textback:migrate`. Don't mix the two methods on the
same database: the script keeps a `textback.schema_migrations` table to remember what it ran.

**Adding a restaurant:** copy `textback\db\seed\restaurants.example.json` to
`textback\db\seed\restaurants.json` (this file is kept out of git because it has owners' cell
numbers), edit it, and run `npm run textback:seed`. Restaurants are matched by `slug`, so
re-running updates them. Set `"active": false` to stop texting for one. If you leave out
`greeting_text`, `sms_template` or `closed_message`, a new restaurant gets the default and an
existing one keeps its current text.
