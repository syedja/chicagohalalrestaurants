/**
 * GET /api/voice/voicemail/<token>
 *
 * The link texted to the owner. Plays the voicemail in the phone's browser.
 * The token is long and random; the link stops working after 30 days.
 */
import { fetchVoicemailAudio } from '@/lib/textback/voicemail';

export const runtime = 'nodejs';

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return new Response('Not found', { status: 404 });

  try {
    const audio = await fetchVoicemailAudio(token);
    if (!audio) return new Response('This voicemail link has expired or does not exist.', { status: 404 });
    if (!audio.ok || !audio.body) {
      console.error(`[textback] voicemail fetch from Twilio failed: HTTP ${audio.status}`);
      return new Response('Could not load the voicemail right now. Please try again later.', { status: 502 });
    }
    return new Response(audio.body, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
      },
    });
  } catch (err) {
    console.error(`[textback] voicemail link error: ${(err as Error).message}`);
    return new Response('Could not load the voicemail right now. Please try again later.', { status: 502 });
  }
}
