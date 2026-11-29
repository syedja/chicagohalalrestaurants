# Missed-Call Text-Back (ChicagoHalalRestaurants.com)

> **Work in progress.** Done so far: (a) database, (b) voice webhook and text-back in demo
> mode, (c) customer replies, delivery status and optional voicemail. The monthly report (d)
> and the full guide with compliance and costs (e) come next.

When a customer calls a restaurant and nobody answers, the restaurant's phone forwards the call
to a Twilio number. Twilio asks this website what to do. The site plays a short greeting, hangs
up, and texts the caller the restaurant's menu/order link and its ChicagoHalalRestaurants.com page.

## Where the code is

The text-back service is part of the website's code (same Vercel project, same database), kept
apart from the site's own files:

```
app/api/voice/incoming/          Twilio calls this for every forwarded call
app/api/sms/incoming/            Twilio calls this when someone texts our number
app/api/sms/status/              Twilio reports delivery status here
app/api/voice/voicemail-done/    Ends the call after a voicemail
app/api/voice/recording-status/  Twilio reports a finished voicemail here
app/api/voice/voicemail/[token]/ The link the owner taps to hear a voicemail
lib/textback/                     All text-back logic
  missed-call.ts                  Greeting, logging, and the checks before texting
  replies.ts / keywords.ts        Customer replies, STOP/START/HELP
  sms.ts                          Sending a text and logging it
  status.ts                       Delivery status updates
  voicemail.ts                    Saving voicemails and the owner's listen link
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
   exact URL. In the same screen, also set Messaging configuration > "A message comes in" to
   `https://www.chicagohalalrestaurants.com/api/sms/incoming` (HTTP POST) so replies work.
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

## Replies, delivery status and voicemail (step c)

### Extra Twilio setting

On each Twilio number: Console > Phone Numbers > Manage > Active numbers > the number >
Messaging configuration > "A message comes in": **Webhook**,
`https://www.chicagohalalrestaurants.com/api/sms/incoming`, **HTTP POST**.
(This works with the Messaging Service left on "Defer to sender's webhook".)
Delivery status and voicemail URLs are sent by the code itself, so they need no console setting.

### What happens when a customer texts back

- **A normal message** is saved in `textback.inbound_replies`. It's forwarded to the owner's
  cell as `[Customer reply via text-back] +1XXXXXXXXXX: their message`, and the customer gets
  one auto-reply: "Thanks! The team will get back to you shortly. To order now: {order_url}".
  "One" means at most one auto-reply per customer per restaurant within `dedupe_hours`.
- **STOP** (also UNSUBSCRIBE, END, QUIT, STOPALL, REVOKE, OPTOUT, CANCEL; the word on its own):
  Twilio blocks further texts to that person and sends its own confirmation. We add them to
  `textback.opt_outs` as a backup and send nothing.
- **START / UNSTOP / YES**: removed from our `opt_outs` for that restaurant. Twilio handles the rest.
- **HELP / INFO**: left to Twilio; we send nothing.
- **Texts from the owner's own cell** are ignored. If the owner replies to a forwarded message,
  it doesn't go to the customer, so the owner should text or call the customer from their own
  phone.

Two points I couldn't confirm in Twilio's current docs. First, whether a STOP is still passed to
our webhook when Twilio's Advanced Opt-Out is off. The code works either way. Second, the exact
default STOP/HELP reply wording.

### Delivery status

Every text we send asks Twilio to report progress to `/api/sms/status`. `textback.sms_events`
keeps the latest status (`sent`, `delivered`, `undelivered`, `failed`) and Twilio's error code.
If reports arrive out of order, a later stage is never overwritten by an earlier one.

### Voicemail (off by default)

Set `"voicemail_enabled": true` for a restaurant in the seed file and run
`npm run textback:seed`. Voicemail only switches on if the restaurant also has an `owner_cell`.

- After the greeting, the caller hears "If you like, leave a short message after the beep...".
  Messages can be up to 2 minutes long. A recording under 2 seconds is treated as a hang-up.
- The owner gets a text like `[Voicemail via text-back] Sabri Nihari: +1XXXXXXXXXX left a 0:45
  message. Listen: https://www.chicagohalalrestaurants.com/api/voice/voicemail/...`.
- Why a link to our site and not Twilio's? Twilio's
  [Recordings docs](https://www.twilio.com/docs/voice/api/recording) say "Twilio enforces HTTP
  Basic Authentication for all media URLs", so Twilio's own link would ask the owner for a
  password. Our link fetches the audio with your Twilio credentials. It's long and random, and it
  stops working after 30 days.
- Optional: set `TWILIO_API_KEY_SID` and `TWILIO_API_KEY_SECRET` (Console > Account > API keys).
  Twilio's docs suggest an API key for downloading recordings. Without them the account SID and
  auth token are used. I haven't been able to test either against real Twilio.
- Recordings stay in your Twilio account, and Twilio may charge for storing them. Check
  [Twilio voice pricing](https://www.twilio.com/en-us/voice/pricing/us).
- **Recording laws:** Twilio's `<Record>` docs remind you that you must follow laws about
  consent to record. Illinois has strict eavesdropping rules. The caller hears that they can
  "leave a message after the beep", but please confirm with a lawyer that this is enough before
  turning voicemail on.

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
