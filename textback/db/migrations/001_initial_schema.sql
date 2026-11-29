-- 001_initial_schema.sql
-- Creates the five tables for the missed-call text-back service.
--
-- You can run this two ways:
--   1. `npm run migrate` (runs every file in db/migrations in order, once), or
--   2. paste it into the Neon console's SQL Editor and click Run.
--
-- Phone numbers are stored in E.164 format: a plus sign, the country code,
-- then the number, with no spaces or dashes. Example: +13125550123.
-- The CHECK constraints below reject anything else, so a typo in the seed
-- file fails loudly instead of silently breaking texting.
--
-- Everything lives in its own Postgres schema named "textback", so these
-- tables can share the website's existing database without ever touching
-- the website's own tables (like studio_users).

CREATE SCHEMA IF NOT EXISTS textback;

-- ---------------------------------------------------------------------------
-- restaurants: one row per restaurant (plus one optional "demo" row).
-- ---------------------------------------------------------------------------
CREATE TABLE textback.restaurants (
  id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

  -- URL-friendly name used in the ChicagoHalalRestaurants.com link,
  -- e.g. "sabri-nihari" -> https://www.chicagohalalrestaurants.com/sabri-nihari
  slug                    text NOT NULL UNIQUE
                          CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name                    text NOT NULL CHECK (length(trim(name)) > 0),

  -- The Twilio number the owner's phone forwards missed calls to.
  -- Each restaurant gets its own Twilio number, so this is how an incoming
  -- call is matched to a restaurant.
  twilio_number           text NOT NULL UNIQUE
                          CHECK (twilio_number ~ '^\+[1-9][0-9]{7,14}$'),

  owner_name              text,
  -- Where customer text replies (and voicemail links, if enabled) are forwarded.
  owner_cell              text
                          CHECK (owner_cell IS NULL OR owner_cell ~ '^\+[1-9][0-9]{7,14}$'),

  order_url               text NOT NULL CHECK (order_url ~ '^https?://'),

  -- Optional: this restaurant's own Twilio Messaging Service (starts with MG).
  -- For US A2P 10DLC each restaurant will likely need its own registered
  -- campaign, and a campaign is attached to a Messaging Service, so in
  -- production each restaurant may get its own. Leave empty to use the
  -- TWILIO_MESSAGING_SERVICE_SID environment variable.
  messaging_service_sid   text CHECK (messaging_service_sid IS NULL OR messaging_service_sid ~ '^MG[0-9a-f]{32}$'),

  -- Spoken to the caller. {Restaurant} is replaced with the name.
  greeting_text           text NOT NULL DEFAULT
    'Assalamu alaikum, thanks for calling {Restaurant}. Sorry we missed you. We''re texting you our menu and order link right now.',

  -- Texted to the caller when the restaurant is open.
  -- Placeholders: {Restaurant} {order_url} {listing_url} {hours}
  sms_template            text NOT NULL DEFAULT
    '{Restaurant}: Sorry we missed your call! Menu & order: {order_url} | Hours, photos & map: {listing_url} Reply STOP to opt out.',

  -- Texted instead of sms_template when the call arrives while closed.
  closed_message          text NOT NULL DEFAULT
    '{Restaurant}: Sorry we missed your call! We''re closed now. Hours: {hours}. Menu & order: {order_url} | {listing_url} Reply STOP to opt out.',

  -- Opening hours. Shape (times are 24-hour, local to "timezone"):
  --   {"timezone":"America/Chicago",
  --    "mon":[["11:00","22:00"]], "tue":[], ... "sun":[["12:00","02:00"]]}
  -- An empty list means closed that day. A close time earlier than the open
  -- time (like 12:00 -> 02:00) means "open past midnight".
  -- An empty object {} means "hours unknown": the open-hours template is
  -- always used.
  hours_json              jsonb NOT NULL DEFAULT '{}'::jsonb
                          CHECK (jsonb_typeof(hours_json) = 'object'),

  -- Don't text the same caller for the same restaurant more than once in
  -- this many hours.
  dedupe_hours            integer NOT NULL DEFAULT 12 CHECK (dedupe_hours BETWEEN 1 AND 720),

  voicemail_enabled       boolean NOT NULL DEFAULT false,
  landline_check_enabled  boolean NOT NULL DEFAULT false,
  active                  boolean NOT NULL DEFAULT true,

  -- Marks the single demo record used when DEMO_MODE=true.
  -- (Added beyond the original spec so `set-demo` can rename the demo
  -- restaurant, including its slug, without losing track of which row it is.)
  is_demo                 boolean NOT NULL DEFAULT false,

  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

-- At most one demo restaurant.
CREATE UNIQUE INDEX restaurants_one_demo ON textback.restaurants (is_demo) WHERE is_demo;

-- ---------------------------------------------------------------------------
-- call_events: one row per forwarded (missed) call.
-- ---------------------------------------------------------------------------
CREATE TABLE textback.call_events (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  restaurant_id  bigint NOT NULL REFERENCES textback.restaurants(id) ON DELETE CASCADE,
  caller         text CHECK (caller IS NULL OR caller ~ '^\+[1-9][0-9]{7,14}$'),
  -- Twilio's ID for the call. UNIQUE so that if Twilio retries the webhook,
  -- the call is only logged (and texted) once.
  call_sid       text NOT NULL UNIQUE,
  received_at    timestamptz NOT NULL DEFAULT now(),
  -- 'pending' (added beyond the spec) is the state between answering the
  -- call and finishing the text; it is updated to one of the others.
  outcome        text NOT NULL DEFAULT 'pending'
                 CHECK (outcome IN ('pending', 'texted', 'deduped', 'opted_out',
                                    'no_caller_id', 'landline', 'error')),
  -- True when the call came in outside opening hours (closed_message used).
  after_hours    boolean NOT NULL DEFAULT false,
  message_sid    text,
  -- Short reason when outcome = 'error' (never contains a full phone number).
  error_detail   text
);

-- Used by the dedupe check ("did we text this caller recently?").
CREATE INDEX call_events_dedupe_idx
  ON textback.call_events (restaurant_id, caller, received_at DESC);
-- Used by the monthly report.
CREATE INDEX call_events_report_idx
  ON textback.call_events (restaurant_id, received_at);

-- ---------------------------------------------------------------------------
-- sms_events: every text we send, with its latest delivery status.
-- ---------------------------------------------------------------------------
CREATE TABLE textback.sms_events (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  restaurant_id  bigint NOT NULL REFERENCES textback.restaurants(id) ON DELETE CASCADE,
  -- Twilio's ID for the message. Status callbacks update the row with this ID.
  message_sid    text NOT NULL UNIQUE,
  -- What the text was for (added beyond the spec, so the monthly report
  -- counts only text-backs to customers, not forwards to the owner).
  kind           text NOT NULL DEFAULT 'textback'
                 CHECK (kind IN ('textback', 'auto_reply', 'owner_forward', 'voicemail_notice')),
  to_number      text NOT NULL,
  -- Twilio status, e.g. queued, sent, delivered, undelivered, failed.
  status         text NOT NULL,
  error_code     text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sms_events_report_idx ON textback.sms_events (restaurant_id, created_at);

-- ---------------------------------------------------------------------------
-- inbound_replies: texts customers send back to a restaurant's Twilio number.
-- ---------------------------------------------------------------------------
CREATE TABLE textback.inbound_replies (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  restaurant_id  bigint NOT NULL REFERENCES textback.restaurants(id) ON DELETE CASCADE,
  from_number    text NOT NULL,
  body           text NOT NULL DEFAULT '',
  -- Twilio's ID for the incoming message (added beyond the spec) so a
  -- retried webhook doesn't forward the same reply to the owner twice.
  message_sid    text UNIQUE,
  received_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX inbound_replies_report_idx ON textback.inbound_replies (restaurant_id, received_at);
CREATE INDEX inbound_replies_from_idx ON textback.inbound_replies (restaurant_id, from_number, received_at DESC);

-- ---------------------------------------------------------------------------
-- opt_outs: people who replied STOP. Our own backup to Twilio's opt-out list.
-- restaurant_id NULL means "never text this number for any restaurant".
-- ---------------------------------------------------------------------------
CREATE TABLE textback.opt_outs (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  phone          text NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  restaurant_id  bigint REFERENCES textback.restaurants(id) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- One opt-out per (phone, restaurant); NULL restaurant counted as its own value.
CREATE UNIQUE INDEX opt_outs_unique ON textback.opt_outs (phone, COALESCE(restaurant_id, 0));
