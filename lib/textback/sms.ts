/**
 * Sending a text and recording it in textback.sms_events.
 */
import { db } from './db';
import { maskPhone } from './phone';
import type { Restaurant } from './restaurant';
import { publicBaseUrl, twilioClient } from './twilio';

export type SmsKind = 'textback' | 'auto_reply' | 'owner_forward' | 'voicemail_notice';

/**
 * Sends `body` to `to` from the restaurant's own Twilio number, through its
 * Messaging Service, and logs it. Returns the Twilio message (sid, status).
 * Throws Twilio's error (which has a numeric .code) if sending fails.
 *
 * Passing both "from" and the Messaging Service makes Twilio use exactly
 * this number. It must be in the service's Sender Pool, or Twilio returns
 * error 21711.
 */
export async function sendSms(r: Restaurant, to: string, body: string, kind: SmsKind) {
  const serviceSid = r.messaging_service_sid || process.env.TWILIO_MESSAGING_SERVICE_SID;
  if (!serviceSid) throw new Error('TWILIO_MESSAGING_SERVICE_SID is not set');

  const message = await twilioClient().messages.create({
    to,
    from: r.twilio_number,
    messagingServiceSid: serviceSid,
    body,
    statusCallback: `${publicBaseUrl()}/api/sms/status`,
  });

  // A status callback can (rarely) arrive before this insert. In that case
  // the row already exists with the newer status; only fix its "kind".
  await db().query(
    `INSERT INTO textback.sms_events (restaurant_id, message_sid, kind, to_number, status)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (message_sid) DO UPDATE SET kind = EXCLUDED.kind`,
    [r.id, message.sid, kind, to, message.status],
  );
  console.log(`[textback] ${r.slug}: sent ${kind} to ${maskPhone(to)} (${message.sid}, ${message.status})`);
  return message;
}

/** Masks phone numbers inside an error message before it's logged or stored. */
export function safeError(err: unknown): string {
  const e = err as { code?: number | string; message?: string };
  const detail = (typeof e.code === 'number' ? `twilio ${e.code}: ` : '') + (e.message ?? 'unknown error');
  return detail.replace(/\+?\d{10,15}/g, (m) => maskPhone(m)).slice(0, 300);
}
