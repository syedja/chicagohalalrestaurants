/**
 * POST /api/sms/incoming
 *
 * Twilio calls this when someone texts one of our Twilio numbers. Set it as
 * the "A message comes in" webhook (HTTP POST) on each Twilio number. See
 * textback/README.md.
 *
 * Always answers with an empty TwiML <Response/> (no reply from Twilio
 * itself). Our forward and auto-reply are sent through the API after the
 * response, so they're logged and get delivery-status updates.
 */
import { after } from 'next/server';
import { handleReply, receiveReply } from '@/lib/textback/replies';
import { readTwilioRequest, twimlResponse } from '@/lib/textback/twilio';

export const runtime = 'nodejs';
export const maxDuration = 30;

const EMPTY = '<?xml version="1.0" encoding="UTF-8"?><Response/>';

export async function POST(request: Request) {
  const params = await readTwilioRequest(request);
  if (!params) {
    console.warn('[textback] rejected /api/sms/incoming: missing or invalid Twilio signature');
    return new Response('Forbidden', { status: 403 });
  }
  try {
    const job = await receiveReply(params);
    if (job) after(() => handleReply(job));
  } catch (err) {
    console.error(`[textback] sms webhook error: ${(err as Error).message}`);
  }
  return twimlResponse(EMPTY);
}
