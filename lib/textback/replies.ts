/**
 * Texts that customers send back to a restaurant's Twilio number.
 *
 * - STOP / START / HELP: Twilio already replies and keeps its own block
 *   list. We only update our backup list (textback.opt_outs) and stay quiet.
 * - Anything else: saved, forwarded to the owner's cell, and answered once
 *   with a short auto-reply.
 * - Texts from the owner's own cell (for example the owner replying to a
 *   forwarded message) are ignored, so nothing loops.
 */
import { db } from './db';
import { keywordType } from './keywords';
import { maskPhone, toE164 } from './phone';
import { findRestaurantByTwilioNumber, type Restaurant } from './restaurant';
import { recordOptOut, TWILIO_UNSUBSCRIBED } from './missed-call';
import { safeError, sendSms } from './sms';
import { renderTemplate } from './templates';

export const AUTO_REPLY_TEMPLATE = 'Thanks! The team will get back to you shortly. To order now: {order_url}';

export interface ReplyJob {
  restaurant: Restaurant;
  from: string;
  body: string;
}

/** Text sent to the owner's cell. Shows the customer's full number so the owner can call back. */
export function ownerForwardText(from: string, body: string): string {
  const prefix = `[Customer reply via text-back] ${from}: `;
  // Keep forwards to at most 1600 characters, Twilio's limit for one message body.
  return prefix + (body.length > 1600 - prefix.length ? body.slice(0, 1597 - prefix.length) + '...' : body);
}

/**
 * Runs while Twilio waits: saves the message and decides what happens next.
 * Returns a job to finish after the response, or null if nothing else to do.
 */
export async function receiveReply(params: Record<string, string>): Promise<ReplyJob | null> {
  const to = toE164(params.To);
  const from = toE164(params.From);
  const body = params.Body ?? '';
  const restaurant = to ? await findRestaurantByTwilioNumber(to) : null;
  if (!restaurant || !from) {
    console.warn(`[textback] text to ${maskPhone(params.To)} from ${maskPhone(params.From)} ignored (unknown restaurant or sender)`);
    return null;
  }
  const tag = `[textback] ${restaurant.slug}: text from ${maskPhone(from)}`;

  if (from === restaurant.owner_cell) {
    console.log(`${tag} is the owner's own cell; ignored (owners reply to customers from their own phone)`);
    return null;
  }

  const kw = keywordType(body, params.OptOutType);
  if (kw === 'STOP') {
    await recordOptOut(from, restaurant.id);
    console.log(`${tag}: STOP keyword, added to opt-outs`);
    return null;
  }
  if (kw === 'START') {
    await db().query(`DELETE FROM textback.opt_outs WHERE phone = $1 AND restaurant_id = $2`, [from, restaurant.id]);
    console.log(`${tag}: START keyword, removed from opt-outs`);
    return null;
  }
  if (kw === 'HELP') {
    console.log(`${tag}: HELP keyword (Twilio answers it)`);
    return null;
  }

  // Save it. message_sid is UNIQUE, so a retried webhook isn't forwarded twice.
  const { rowCount } = await db().query(
    `INSERT INTO textback.inbound_replies (restaurant_id, from_number, body, message_sid)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (message_sid) DO NOTHING`,
    [restaurant.id, from, body, params.MessageSid ?? null],
  );
  if (!rowCount) {
    console.log(`${tag} [repeat webhook, ignored]`);
    return null;
  }
  console.log(`${tag} saved`);
  return { restaurant, from, body };
}

/** Forwards the reply to the owner and sends the one-time auto-reply. Never throws. */
export async function handleReply(job: ReplyJob): Promise<void> {
  const { restaurant: r, from, body } = job;
  const tag = `[textback] ${r.slug}: reply from ${maskPhone(from)}`;

  if (r.owner_cell) {
    try {
      await sendSms(r, r.owner_cell, ownerForwardText(from, body), 'owner_forward');
    } catch (err) {
      console.error(`${tag}: forward to owner failed: ${safeError(err)}`);
    }
  } else {
    console.warn(`${tag}: no owner_cell set, reply not forwarded`);
  }

  try {
    // "Once": only if we haven't auto-replied to this number for this
    // restaurant within the restaurant's dedupe window.
    const { rowCount } = await db().query(
      `SELECT 1 FROM textback.sms_events
        WHERE restaurant_id = $1 AND to_number = $2 AND kind = 'auto_reply'
          AND created_at > now() - make_interval(hours => $3)
        LIMIT 1`,
      [r.id, from, r.dedupe_hours],
    );
    if (rowCount) return;
    await sendSms(r, from, renderTemplate(AUTO_REPLY_TEMPLATE, r), 'auto_reply');
  } catch (err) {
    if ((err as { code?: number }).code === TWILIO_UNSUBSCRIBED) {
      await recordOptOut(from, r.id).catch(() => {});
      return;
    }
    console.error(`${tag}: auto-reply failed: ${safeError(err)}`);
  }
}
