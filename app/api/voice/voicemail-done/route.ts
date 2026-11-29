/**
 * POST /api/voice/voicemail-done
 *
 * Twilio requests this when the caller finishes a voicemail (the <Record>
 * "action"). It just thanks them and hangs up. The recording itself is
 * handled by /api/voice/recording-status.
 */
import { readTwilioRequest, twimlResponse } from '@/lib/textback/twilio';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!(await readTwilioRequest(request))) return new Response('Forbidden', { status: 403 });
  return twimlResponse(
    '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Thank you. JazakAllah khair.</Say><Hangup/></Response>',
  );
}
