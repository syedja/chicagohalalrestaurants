/**
 * Twilio helpers: the API client and webhook signature checking.
 * Uses the official "twilio" npm package (v6). Method names were checked
 * against the package's own type definitions.
 */
import twilio from 'twilio';

let client: ReturnType<typeof twilio> | undefined;

/** Twilio API client, using TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN. */
export function twilioClient() {
  if (!client) {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    if (!sid || !token) throw new Error('TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be set');
    client = twilio(sid, token);
  }
  return client;
}

/** PUBLIC_BASE_URL without a trailing slash, e.g. https://www.chicagohalalrestaurants.com */
export function publicBaseUrl(): string {
  const base = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
  if (!base) throw new Error('PUBLIC_BASE_URL is not set');
  return base;
}

/**
 * Reads Twilio's form-encoded POST body and checks the X-Twilio-Signature
 * header. Returns the parameters if the request really came from Twilio,
 * or null if it didn't.
 *
 * Twilio signs the exact URL it was told to call. Behind Vercel the URL the
 * app sees can differ (host, http vs https), so the URL is rebuilt from
 * PUBLIC_BASE_URL. This means PUBLIC_BASE_URL must match the webhook URL in
 * the Twilio console exactly (including "www.").
 */
export async function readTwilioRequest(request: Request): Promise<Record<string, string> | null> {
  const signature = request.headers.get('x-twilio-signature');
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!signature || !token) return null;

  const form = await request.formData();
  const params: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') params[key] = value;
  }
  const incoming = new URL(request.url);
  const url = publicBaseUrl() + incoming.pathname + incoming.search;
  return twilio.validateRequest(token, signature, url, params) ? params : null;
}

/** An XML (TwiML) HTTP response. */
export function twimlResponse(xml: string): Response {
  return new Response(xml, { status: 200, headers: { 'Content-Type': 'text/xml' } });
}
