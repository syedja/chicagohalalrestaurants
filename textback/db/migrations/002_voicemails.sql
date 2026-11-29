-- 002_voicemails.sql
-- Voicemails left by callers, for restaurants with voicemail_enabled = true.
--
-- Twilio protects recording files with a password (HTTP Basic Auth), so the
-- owner can't open Twilio's link directly. Instead the owner gets a link to
-- this website, /api/voice/voicemail/<access_token>, which fetches the audio
-- from Twilio and plays it. access_token is a long random value, so the link
-- can't be guessed. Links stop working after 30 days (see the route).

CREATE TABLE textback.voicemails (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  restaurant_id   bigint NOT NULL REFERENCES textback.restaurants(id) ON DELETE CASCADE,
  call_sid        text NOT NULL,
  caller          text,
  recording_sid   text NOT NULL UNIQUE,
  recording_url   text NOT NULL,
  duration_sec    integer NOT NULL DEFAULT 0,
  access_token    text NOT NULL UNIQUE,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX voicemails_report_idx ON textback.voicemails (restaurant_id, created_at);
