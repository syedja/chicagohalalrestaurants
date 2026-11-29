/**
 * POST /api/voice/incoming
 *
 * Twilio calls this when a missed call is forwarded to one of our Twilio
 * numbers. Set it as the "A call comes in" webhook (HTTP POST) on each
 * Twilio number. See textback/README.md.
 */
import { after } from 'next/server';
import { answerMissedCall, sendTextBack } from '@/lib/textback/missed-call';
import { readTwilioRequest, twimlResponse } from '@/lib/textback/twilio';

export const runtime = 'nodejs';
// Gives the text (sent after the call is answered) time to finish.
export const maxDuration = 30;

export async function POST(request: Request) {
  const params = await readTwilioRequest(request);
  if (!params) {
    console.warn('[textback] rejected /api/voice/incoming: missing or invalid Twilio signature');
    return new Response('Forbidden', { status: 403 });
  }

  try {
    const { twiml, job } = await answerMissedCall(params);
    if (job) after(() => sendTextBack(job));
    return twimlResponse(twiml);
  } catch (err) {
    // Database down or similar: still greet the caller politely.
    console.error(`[textback] voice webhook error: ${(err as Error).message}`);
    return twimlResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thanks for calling. Sorry we missed you. Please try again shortly.</Say><Hangup/></Response>',
    );
  }
}
