/**
 * The missed-call flow:
 *   1. answerMissedCall() runs while Twilio waits on the phone line. It logs
 *      the call and returns the spoken greeting (TwiML). It must be quick:
 *      Twilio allows at most 15 seconds for call webhooks.
 *   2. sendTextBack() runs right after the response has been sent (Next.js
 *      after()), so a slow text never delays the greeting.
 */
import twilio from 'twilio';
import { db } from './db';
import { checkCaller, withinDedupeWindow } from './caller';
import { isOpenAt } from './hours';
import { maskPhone, toE164 } from './phone';
import { findRestaurantByTwilioNumber, type Restaurant } from './restaurant';
import { renderTemplate } from './templates';
import { twilioClient } from './twilio';

type Outcome = 'texted' | 'deduped' | 'opted_out' | 'no_caller_id' | 'landline' | 'error';

/** Twilio error code for "this person replied STOP to this sender". */
const TWILIO_UNSUBSCRIBED = 21610;

export interface TextBackJob {
  callEventId: string;
  restaurant: Restaurant;
  caller: string;
  afterHours: boolean;
}

/** What answerMissedCall() decided: the TwiML to return, and a text to send (if any). */
export interface AnswerResult {
  twiml: string;
  job: TextBackJob | null;
}

function sayAndHangUp(text: string): string {
  const response = new twilio.twiml.VoiceResponse();
  response.say(text);
  response.hangup();
  return response.toString();
}

export async function answerMissedCall(params: Record<string, string>): Promise<AnswerResult> {
  const callSid = params.CallSid ?? '';
  const to = toE164(params.To);
  const restaurant = to ? await findRestaurantByTwilioNumber(to) : null;

  if (!restaurant) {
    console.warn(`[textback] call to ${maskPhone(params.To)} doesn't match an active restaurant; no text sent`);
    return { twiml: sayAndHangUp('Thanks for calling. Sorry we missed you. Please try again later.'), job: null };
  }

  const greeting = renderTemplate(restaurant.greeting_text, restaurant);
  const caller = checkCaller(params.From);
  const afterHours = !restaurant.is_demo && !isOpenAt(restaurant.hours_json, new Date());

  // Log the call. call_sid is UNIQUE, so if Twilio retries this webhook the
  // insert does nothing and we don't text twice.
  const { rows } = await db().query<{ id: string }>(
    `INSERT INTO textback.call_events (restaurant_id, caller, call_sid, outcome, after_hours, error_detail)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (call_sid) DO NOTHING
     RETURNING id`,
    [
      restaurant.id,
      caller.ok ? caller.phone : null,
      callSid,
      caller.ok ? 'pending' : 'no_caller_id',
      afterHours,
      caller.ok ? null : caller.reason,
    ],
  );

  const isRetry = rows.length === 0;
  console.log(
    `[textback] ${restaurant.slug}: call from ${maskPhone(params.From)}` +
      (caller.ok ? '' : ` (not textable: ${caller.reason})`) +
      (afterHours ? ' after hours' : '') +
      (isRetry ? ' [repeat webhook, ignored]' : ''),
  );

  const job = caller.ok && !isRetry ? { callEventId: rows[0].id, restaurant, caller: caller.phone, afterHours } : null;
  // Voicemail (voicemail_enabled) is added in step (c).
  return { twiml: sayAndHangUp(greeting), job };
}

async function finish(callEventId: string, outcome: Outcome, messageSid: string | null, detail: string | null) {
  await db().query(
    `UPDATE textback.call_events SET outcome = $2, message_sid = $3, error_detail = $4 WHERE id = $1`,
    [callEventId, outcome, messageSid, detail],
  );
}

/** Checks opt-out, dedupe and (optionally) landline, then sends the text. Never throws. */
export async function sendTextBack(job: TextBackJob): Promise<void> {
  const { callEventId, restaurant: r, caller, afterHours } = job;
  const tag = `[textback] ${r.slug}: ${maskPhone(caller)}`;
  try {
    // 1. Opted out (our own list)? restaurant_id NULL means "all restaurants".
    const optOut = await db().query(
      `SELECT 1 FROM textback.opt_outs WHERE phone = $1 AND (restaurant_id IS NULL OR restaurant_id = $2) LIMIT 1`,
      [caller, r.id],
    );
    if (optOut.rowCount) {
      console.log(`${tag} opted out, not texting`);
      return finish(callEventId, 'opted_out', null, null);
    }

    // 2. Already texted recently? (Skipped for the demo restaurant so you
    //    can demo again and again from the same phone.)
    if (!r.is_demo) {
      const { rows } = await db().query<{ received_at: Date }>(
        `SELECT received_at FROM textback.call_events
          WHERE restaurant_id = $1 AND caller = $2 AND outcome = 'texted' AND id <> $3
          ORDER BY received_at DESC LIMIT 1`,
        [r.id, caller, callEventId],
      );
      if (withinDedupeWindow(rows[0]?.received_at ?? null, new Date(), r.dedupe_hours)) {
        console.log(`${tag} already texted within ${r.dedupe_hours}h, not texting`);
        return finish(callEventId, 'deduped', null, null);
      }
    }

    // 3. Landline? (Optional, costs money per lookup; off by default.)
    if (r.landline_check_enabled) {
      try {
        const info = await twilioClient().lookups.v2.phoneNumbers(caller).fetch({ fields: 'line_type_intelligence' });
        const type = info.lineTypeIntelligence?.type;
        if (type === 'landline') {
          console.log(`${tag} is a landline, not texting`);
          return finish(callEventId, 'landline', null, null);
        }
      } catch (err) {
        // If the lookup fails, send anyway rather than miss a customer.
        console.warn(`${tag} landline lookup failed (${(err as Error).message}); texting anyway`);
      }
    }

    // 4. Send. Passing both "from" and the Messaging Service makes Twilio
    //    send from this restaurant's own number (it must be in the service's
    //    sender pool, or Twilio returns error 21711), so replies come back to
    //    the right restaurant.
    const serviceSid = r.messaging_service_sid || process.env.TWILIO_MESSAGING_SERVICE_SID;
    if (!serviceSid) throw new Error('TWILIO_MESSAGING_SERVICE_SID is not set');
    const body = renderTemplate(afterHours ? r.closed_message : r.sms_template, r);

    let message;
    try {
      message = await twilioClient().messages.create({
        to: caller,
        from: r.twilio_number,
        messagingServiceSid: serviceSid,
        body,
        // Delivery-status callbacks (/api/sms/status) are added in step (c).
      });
    } catch (err) {
      const code = (err as { code?: number }).code;
      if (code === TWILIO_UNSUBSCRIBED) {
        // They replied STOP at some point; remember it in our own table too.
        await db().query(
          `INSERT INTO textback.opt_outs (phone, restaurant_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [caller, r.id],
        );
        console.log(`${tag} Twilio says this number opted out (21610), not texting`);
        return finish(callEventId, 'opted_out', null, 'twilio 21610');
      }
      throw err;
    }

    await db().query(
      `INSERT INTO textback.sms_events (restaurant_id, message_sid, kind, to_number, status)
       VALUES ($1, $2, 'textback', $3, $4)
       ON CONFLICT (message_sid) DO NOTHING`,
      [r.id, message.sid, caller, message.status],
    );
    await finish(callEventId, 'texted', message.sid, null);
    console.log(`${tag} texted (${message.sid}, status ${message.status})`);
  } catch (err) {
    const e = err as { code?: number | string; message?: string };
    const detail = (typeof e.code === 'number' ? `twilio ${e.code}: ` : '') + (e.message ?? 'unknown error');
    // Twilio error messages can include the full phone number; mask it.
    const safe = detail.replace(/\+?\d{10,15}/g, (m) => maskPhone(m)).slice(0, 300);
    console.error(`${tag} text failed: ${safe}`);
    await finish(callEventId, 'error', null, safe).catch(() => {});
  }
}
