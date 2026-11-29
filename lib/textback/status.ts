/**
 * Delivery status updates for texts we sent (Twilio status callbacks).
 *
 * Twilio reports a text's progress: queued/accepted -> sending -> sent ->
 * delivered (or failed / undelivered). The updates can, in principle, reach
 * us out of order, so a later stage is never overwritten by an earlier one.
 */
import { db } from './db';

const RANK: Record<string, number> = {
  accepted: 0, scheduled: 0, queued: 1, sending: 2, sent: 3,
  delivered: 4, undelivered: 4, failed: 4, read: 5, canceled: 4,
};

/** True if moving from `current` to `next` is progress (or the same stage with new info). */
export function isNewerStatus(current: string, next: string): boolean {
  return (RANK[next] ?? 0) >= (RANK[current] ?? 0);
}

export async function recordStatus(params: Record<string, string>): Promise<void> {
  // Twilio also sends the older name SmsSid with the same value.
  const sid = params.MessageSid || params.SmsSid;
  const status = (params.MessageStatus || params.SmsStatus || '').toLowerCase();
  if (!sid || !status) return;
  const errorCode = params.ErrorCode || null;

  const { rows } = await db().query<{ status: string }>(
    `SELECT status FROM textback.sms_events WHERE message_sid = $1`,
    [sid],
  );
  if (rows.length === 0) {
    // The callback beat our own insert (rare). Save what we know; the insert
    // in sms.ts fills in the kind.
    await db().query(
      `INSERT INTO textback.sms_events (restaurant_id, message_sid, to_number, status, error_code)
       SELECT id, $2, $3, $4, $5 FROM textback.restaurants WHERE twilio_number = $1
       ON CONFLICT (message_sid) DO NOTHING`,
      [params.From ?? '', sid, params.To ?? '', status, errorCode],
    );
    return;
  }
  if (!isNewerStatus(rows[0].status, status)) return;
  await db().query(
    `UPDATE textback.sms_events
        SET status = $2, error_code = COALESCE($3, error_code), updated_at = now()
      WHERE message_sid = $1`,
    [sid, status, errorCode],
  );
}
