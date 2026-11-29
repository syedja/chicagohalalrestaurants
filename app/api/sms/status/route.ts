/**
 * POST /api/sms/status
 *
 * Twilio reports delivery progress (sent, delivered, failed, undelivered,
 * with an error code) for every text we send. The URL is passed with each
 * message, so nothing needs setting in the Twilio console for this one.
 */
import { recordStatus } from '@/lib/textback/status';
import { readTwilioRequest } from '@/lib/textback/twilio';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const params = await readTwilioRequest(request);
  if (!params) {
    console.warn('[textback] rejected /api/sms/status: missing or invalid Twilio signature');
    return new Response('Forbidden', { status: 403 });
  }
  try {
    await recordStatus(params);
  } catch (err) {
    // A 500 here makes Twilio log a warning; it doesn't affect the text.
    console.error(`[textback] status callback error: ${(err as Error).message}`);
    return new Response('Error', { status: 500 });
  }
  return new Response(null, { status: 204 });
}
