/**
 * Voicemail (only for restaurants with voicemail_enabled = true).
 *
 * After a caller leaves a message, Twilio reports the finished recording to
 * /api/voice/recording-status. We save it and text the owner a link to
 * /api/voice/voicemail/<token> on this website.
 *
 * Why not text Twilio's own recording link? Twilio's Recordings docs say
 * "Twilio enforces HTTP Basic Authentication for all media URLs", so the
 * owner's phone would ask for a username and password. Our link fetches the
 * audio from Twilio with our credentials and plays it.
 */
import { randomBytes } from 'node:crypto';
import { db } from './db';
import { maskPhone } from './phone';
import type { Restaurant } from './restaurant';
import { safeError, sendSms } from './sms';
import { publicBaseUrl } from './twilio';

/** Voicemail links stop working after this many days. */
export const VOICEMAIL_LINK_DAYS = 30;

/** Recordings shorter than this are treated as hang-ups and ignored. */
const MIN_SECONDS = 2;

/** "0:45", "2:00" */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function voicemailNoticeText(restaurantName: string, caller: string | null, seconds: number, link: string) {
  return `[Voicemail via text-back] ${restaurantName}: ${caller ?? 'A caller with hidden caller ID'} left a ${formatDuration(seconds)} message. Listen: ${link}`;
}

export async function handleRecordingStatus(params: Record<string, string>): Promise<void> {
  const status = params.RecordingStatus;
  const seconds = Number(params.RecordingDuration ?? 0);
  const recordingSid = params.RecordingSid;
  const recordingUrl = params.RecordingUrl;
  if (status !== 'completed' || !recordingSid || !recordingUrl) return;

  const { rows } = await db().query<Restaurant & { caller: string | null }>(
    `SELECT r.*, c.caller FROM textback.call_events c
       JOIN textback.restaurants r ON r.id = c.restaurant_id
      WHERE c.call_sid = $1`,
    [params.CallSid ?? ''],
  );
  const row = rows[0];
  if (!row) {
    console.warn('[textback] recording for an unknown call; ignored');
    return;
  }
  const tag = `[textback] ${row.slug}: voicemail from ${maskPhone(row.caller)}`;
  if (seconds < MIN_SECONDS) {
    console.log(`${tag} was ${seconds}s, ignored`);
    return;
  }

  const token = randomBytes(24).toString('base64url');
  const inserted = await db().query(
    `INSERT INTO textback.voicemails
       (restaurant_id, call_sid, caller, recording_sid, recording_url, duration_sec, access_token)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (recording_sid) DO NOTHING`,
    [row.id, params.CallSid, row.caller, recordingSid, recordingUrl, seconds, token],
  );
  if (!inserted.rowCount) return; // Twilio retried; already handled.

  if (!row.owner_cell) {
    console.warn(`${tag}: saved, but no owner_cell to notify`);
    return;
  }
  const link = `${publicBaseUrl()}/api/voice/voicemail/${token}`;
  try {
    await sendSms(row, row.owner_cell, voicemailNoticeText(row.name, row.caller, seconds, link), 'voicemail_notice');
  } catch (err) {
    console.error(`${tag}: owner notice failed: ${safeError(err)}`);
  }
}

/**
 * Fetches the MP3 for a voicemail link. Returns null if the link is unknown
 * or expired. Uses TWILIO_API_KEY_SID / TWILIO_API_KEY_SECRET if set (what
 * Twilio's Recordings docs suggest), otherwise the account SID and auth token.
 */
export async function fetchVoicemailAudio(token: string): Promise<Response | null> {
  const { rows } = await db().query<{ recording_url: string }>(
    `SELECT recording_url FROM textback.voicemails
      WHERE access_token = $1 AND created_at > now() - make_interval(days => $2)`,
    [token, VOICEMAIL_LINK_DAYS],
  );
  if (!rows[0]) return null;

  const user = process.env.TWILIO_API_KEY_SID || process.env.TWILIO_ACCOUNT_SID || '';
  const pass = process.env.TWILIO_API_KEY_SECRET || process.env.TWILIO_AUTH_TOKEN || '';
  // Twilio's <Record> docs: append ".mp3" to RecordingUrl to get MP3 (default is WAV).
  return fetch(`${rows[0].recording_url}.mp3`, {
    headers: { Authorization: 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64') },
  });
}
