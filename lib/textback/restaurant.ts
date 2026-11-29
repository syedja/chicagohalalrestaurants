/**
 * Reading restaurant records, including the demo record.
 */
import { db } from './db';

export interface Restaurant {
  id: string; // bigint comes back from pg as a string
  slug: string;
  name: string;
  twilio_number: string;
  owner_name: string | null;
  owner_cell: string | null;
  order_url: string;
  messaging_service_sid: string | null;
  greeting_text: string;
  sms_template: string;
  closed_message: string;
  hours_json: Record<string, unknown>;
  dedupe_hours: number;
  voicemail_enabled: boolean;
  landline_check_enabled: boolean;
  active: boolean;
  is_demo: boolean;
}

/** True when the DEMO_MODE environment variable is exactly "true". */
export function demoModeOn(): boolean {
  return process.env.DEMO_MODE?.trim().toLowerCase() === 'true';
}

/**
 * Finds the active restaurant that owns this Twilio number.
 * The demo restaurant is only returned while DEMO_MODE=true, so a demo
 * number can't text anyone by accident after demos are switched off.
 */
export async function findRestaurantByTwilioNumber(twilioNumber: string): Promise<Restaurant | null> {
  const { rows } = await db().query<Restaurant>(
    `SELECT * FROM textback.restaurants
      WHERE twilio_number = $1 AND active
        AND (NOT is_demo OR $2::boolean)
      LIMIT 1`,
    [twilioNumber, demoModeOn()],
  );
  return rows[0] ?? null;
}
