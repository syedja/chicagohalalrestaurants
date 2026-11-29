/**
 * Deciding whether a caller's number can be texted.
 */
import { toE164 } from './phone';

/**
 * When caller ID is blocked or missing, Twilio spells a word on the keypad
 * and puts those digits in "From". Source (Twilio Help Center, "Why am I
 * getting calls from these strange numbers?"):
 * https://support.twilio.com/hc/en-us/articles/223179988
 *   RESTRICTED 7378742833, BLOCKED 2562533, UNKNOWN 8656696,
 *   ANONYMOUS 266696687, UNAVAILABLE 86282452253, EMPTY / no caller ID 464
 * That article is on Twilio's older help site, so this list could change.
 */
const PLACEHOLDER_DIGITS = new Set(['7378742833', '2562533', '8656696', '266696687', '86282452253', '464']);

export type CallerCheck =
  | { ok: true; phone: string }
  | { ok: false; reason: 'missing' | 'blocked' | 'not_us_canada' };

/**
 * Returns the caller's E.164 number if we may text it.
 * Only US/Canada (+1) numbers are texted: other countries cost more and
 * aren't covered by US A2P 10DLC registration.
 */
export function checkCaller(from: string | null | undefined): CallerCheck {
  if (!from || !from.trim()) return { ok: false, reason: 'missing' };
  const digits = from.replace(/\D/g, '');
  if (/[a-z]/i.test(from) || PLACEHOLDER_DIGITS.has(digits)) return { ok: false, reason: 'blocked' };
  const phone = toE164(from);
  if (!phone) return { ok: false, reason: 'blocked' };
  if (!phone.startsWith('+1')) return { ok: false, reason: 'not_us_canada' };
  return { ok: true, phone };
}

/** True if the last text-back was sent less than `dedupeHours` ago. */
export function withinDedupeWindow(lastTextedAt: Date | null, now: Date, dedupeHours: number): boolean {
  if (!lastTextedAt) return false;
  return now.getTime() - lastTextedAt.getTime() < dedupeHours * 60 * 60 * 1000;
}
