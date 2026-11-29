/**
 * Phone number helpers.
 *
 * E.164 is the international format Twilio uses: "+", country code, number.
 * Example: (312) 555-0123  ->  +13125550123
 */

const E164 = /^\+[1-9]\d{7,14}$/;

/** True if the value is already a valid E.164 number. */
export function isE164(value: string | null | undefined): value is string {
  return typeof value === 'string' && E164.test(value);
}

/**
 * Turns a phone number typed by a person into E.164.
 * Assumes a US/Canada number (+1) when no country code is given.
 * Returns null if the input can't be a real phone number.
 *
 *   "(312) 555-0123"   -> "+13125550123"
 *   "1-312-555-0123"   -> "+13125550123"
 *   "+44 20 7946 0958" -> "+442079460958"
 *   "anonymous"        -> null
 */
export function toE164(input: string | null | undefined): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (trimmed === '') return null;

  const hasPlus = trimmed.startsWith('+');
  // Reject anything with letters (e.g. "anonymous", "Restricted").
  if (/[a-z]/i.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');

  let candidate: string;
  if (hasPlus) {
    candidate = '+' + digits;
  } else if (digits.length === 10) {
    candidate = '+1' + digits;
  } else if (digits.length === 11 && digits.startsWith('1')) {
    candidate = '+' + digits;
  } else {
    return null;
  }

  if (!E164.test(candidate)) return null;
  // A North American number must be exactly +1 and 10 digits, and the area
  // code and exchange can't start with 0 or 1.
  if (candidate.startsWith('+1')) {
    if (!/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(candidate)) return null;
  }
  return candidate;
}

/**
 * Hides all but the last 4 digits, for logs.
 *   "+13125550123" -> "***0123"
 * Use this for every phone number written to console logs.
 * (Full numbers are stored only in the database.)
 */
export function maskPhone(value: string | null | undefined): string {
  if (!value) return '(none)';
  const digits = value.replace(/\D/g, '');
  if (digits.length < 4) return '***';
  return '***' + digits.slice(-4);
}
