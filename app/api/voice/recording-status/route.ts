/**
 * POST /api/voice/recording-status
 *
 * Twilio calls this when a voicemail recording is ready. Saves it and texts
 * the owner a link. The URL is set inside the call's TwiML, so nothing needs
 * setting in the Twilio console for this one.
 */
import { after } from 'next/server';
import { handleRecordingStatus } from '@/lib/textback/voicemail';
import { readTwilioRequest } from '@/lib/textback/twilio';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(request: Request) {
  const params = await readTwilioRequest(request);
  if (!params) {
    console.warn('[textback] rejected /api/voice/recording-status: missing or invalid Twilio signature');
    return new Response('Forbidden', { status: 403 });
  }
  after(() =>
    handleRecordingStatus(params).catch((err) =>
      console.error(`[textback] recording status error: ${(err as Error).message}`),
    ),
  );
  return new Response(null, { status: 204 });
}
