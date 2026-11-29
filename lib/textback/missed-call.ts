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
import { safeError, sendSms } from './sms';
import { renderTemplate } from './templates';
import { publicBaseUrl, twilioClient } from './twilio';

type Outcome = 'texted' | 'deduped' | 'opted_out' | 'no_caller_id' | 'landline' | 'error';

/** Twilio error code for "this person replied STOP to this sender". */
export const TWILIO_UNSUBSCRIBED = 21610;

/** Longest voicemail, in seconds. Twilio's own default is 3600 (1 hour). */
export const VOICEMAIL_MAX_SECONDS = 120;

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

/**
 * Greeting, then a voicemail after the beep. When recording ends, Twilio
 * requests the "action" URL (which just hangs up). Without an action,
 * Twilio would re-request this webhook and loop. The finished recording is
 * reported separately to recordingStatusCallback.
 */
function sayAndRecord(text: string): string {
  const base = publicBaseUrl();
  const response = new twilio.twiml.VoiceResponse();
  response.say(text);
  response.say('If you like, leave a short message after the beep, and the team will get back to you.');
  response.record({
    maxLength: VOICEMAIL_MAX_SECONDS,
    timeout: 5,
    playBeep: true,
    action: `${base}/api/voice/voicemail-done`,
    recordingStatusCallback: `${base}/api/voice/recording-status`,
    recordingStatusCallbackEvent: ['completed'],
  });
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
  // Voicemail needs someone to send it to.
  const twiml =
    restaurant.voicemail_enabled && restaurant.owner_cell ? sayAndRecord(greeting) : sayAndHangUp(greeting);
  return { twiml, job };
}

async function finish(callEventId: string, outcome: Outcome, messageSid: string | null, detail: string | null) {
  await db().query(
    `UPDATE textback.call_events SET outcome = $2, message_sid = $3, error_detail = $4 WHERE id = $1`,
    [callEventId, outcome, messageSid, detail],
  );
}

/** Saves an opt-out in our own table (backup to Twilio's own list). */
export async function recordOptOut(phone: string, restaurantId: string | null) {
  await db().query(
    `INSERT INTO textback.opt_outs (phone, restaurant_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [phone, restaurantId],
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
        if (info.lineTypeIntelligence?.type === 'landline') {
          console.log(`${tag} is a landline, not texting`);
          return finish(callEventId, 'landline', null, null);
        }
      } catch (err) {
        // If the lookup fails, send anyway rather than miss a customer.
        console.warn(`${tag} landline lookup failed (${safeError(err)}); texting anyway`);
      }
    }

    // 4. Send, from this restaurant's own number so replies come back here.
    const body = renderTemplate(afterHours ? r.closed_message : r.sms_template, r);
    try {
      const message = await sendSms(r, caller, body, 'textback');
      await finish(callEventId, 'texted', message.sid, null);
    } catch (err) {
      if ((err as { code?: number }).code === TWILIO_UNSUBSCRIBED) {
        // They replied STOP at some point; remember it in our own table too.
        await recordOptOut(caller, r.id);
        console.log(`${tag} Twilio says this number opted out (21610), not texting`);
        return finish(callEventId, 'opted_out', null, 'twilio 21610');
      }
      throw err;
    }
  } catch (err) {
    const safe = safeError(err);
    console.error(`${tag} text failed: ${safe}`);
    await finish(callEventId, 'error', null, safe).catch(() => {});
  }
}
