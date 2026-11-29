/**
 * Opt-out / opt-in / help keywords.
 *
 * Twilio handles these itself for every message to our numbers: it adds
 * the number to its own block list and sends its own confirmation, and
 * after that it refuses our texts to that person (error 21610). This file
 * only lets us keep our own copy of the list and stay quiet.
 *
 * Keyword lists are from Twilio's Advanced Opt-Out guide
 * (https://www.twilio.com/docs/messaging/tutorials/advanced-opt-out,
 * updated Sep 25, 2026): default opt-out keywords for long codes are
 * STOP, UNSUBSCRIBE, END, QUIT, STOPALL, REVOKE, OPTOUT and CANCEL; opt-in
 * examples START, UNSTOP, YES; help examples HELP, INFO. Matching is
 * case-insensitive. When Advanced Opt-Out is turned on, Twilio also sends
 * an OptOutType parameter (STOP, START or HELP), which is used first.
 */
export type KeywordType = 'STOP' | 'START' | 'HELP' | null;

const STOP_WORDS = new Set(['STOP', 'UNSUBSCRIBE', 'END', 'QUIT', 'STOPALL', 'REVOKE', 'OPTOUT', 'CANCEL']);
const START_WORDS = new Set(['START', 'UNSTOP', 'YES']);
const HELP_WORDS = new Set(['HELP', 'INFO']);

export function keywordType(body: string | undefined, optOutType?: string): KeywordType {
  const fromTwilio = optOutType?.trim().toUpperCase();
  if (fromTwilio === 'STOP' || fromTwilio === 'START' || fromTwilio === 'HELP') return fromTwilio;

  // A keyword only counts when it is the whole message ("Stop", " STOP. "),
  // not inside a sentence ("can't stop thinking about your biryani").
  const word = (body ?? '').trim().replace(/[.!]+$/, '').toUpperCase();
  if (STOP_WORDS.has(word)) return 'STOP';
  if (START_WORDS.has(word)) return 'START';
  if (HELP_WORDS.has(word)) return 'HELP';
  return null;
}
