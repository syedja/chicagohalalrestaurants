/**
 * Checks one restaurant entry from the seed JSON file and converts it into
 * the exact values stored in the database. Kept separate from the seed
 * script so it can be unit-tested without a database.
 */
import { toE164 } from './phone';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** What you write in restaurants.json. Only slug, name, twilio_number and order_url are required. */
export interface RestaurantInput {
  slug: string;
  name: string;
  twilio_number: string;
  order_url: string;
  owner_name?: string | null;
  messaging_service_sid?: string | null;
  owner_cell?: string | null;
  greeting_text?: string;
  sms_template?: string;
  closed_message?: string;
  hours_json?: Record<string, unknown>;
  dedupe_hours?: number;
  voicemail_enabled?: boolean;
  landline_check_enabled?: boolean;
  active?: boolean;
}

/** A checked entry. Optional text fields left undefined keep the database default. */
export interface RestaurantRow {
  slug: string;
  name: string;
  twilio_number: string;
  order_url: string;
  owner_name: string | null;
  messaging_service_sid: string | null;
  owner_cell: string | null;
  greeting_text?: string;
  sms_template?: string;
  closed_message?: string;
  hours_json: Record<string, unknown>;
  dedupe_hours: number;
  voicemail_enabled: boolean;
  landline_check_enabled: boolean;
  active: boolean;
}

/** Returns the checked row, or throws an Error listing every problem found. */
export function validateRestaurant(input: unknown, label = 'restaurant'): RestaurantRow {
  const errors: string[] = [];
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new Error(`${label}: must be an object like {"slug": "...", "name": "...", ...}`);
  }
  const r = input as Record<string, unknown>;

  const str = (key: string, required: boolean): string | undefined => {
    const v = r[key];
    if (v === undefined || v === null || v === '') {
      if (required) errors.push(`"${key}" is required`);
      return undefined;
    }
    if (typeof v !== 'string') {
      errors.push(`"${key}" must be text`);
      return undefined;
    }
    return v.trim();
  };

  const slug = str('slug', true);
  if (slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    errors.push(`"slug" must be lowercase letters, numbers and single dashes (got "${slug}")`);
  }
  const name = str('name', true);

  const rawTwilio = str('twilio_number', true);
  const twilio_number = rawTwilio ? toE164(rawTwilio) : null;
  if (rawTwilio && !twilio_number) errors.push(`"twilio_number" is not a valid phone number (got "${rawTwilio}")`);

  const rawCell = str('owner_cell', false);
  const owner_cell = rawCell ? toE164(rawCell) : null;
  if (rawCell && !owner_cell) errors.push(`"owner_cell" is not a valid phone number (got "${rawCell}")`);

  const order_url = str('order_url', true);
  if (order_url && !/^https?:\/\/\S+$/.test(order_url)) {
    errors.push(`"order_url" must start with https:// (got "${order_url}")`);
  }

  const hours = r.hours_json ?? {};
  if (typeof hours !== 'object' || hours === null || Array.isArray(hours)) {
    errors.push('"hours_json" must be an object');
  } else {
    for (const [key, value] of Object.entries(hours)) {
      if (key === 'timezone') {
        if (typeof value !== 'string') errors.push('"hours_json.timezone" must be text like "America/Chicago"');
        continue;
      }
      if (!(DAYS as readonly string[]).includes(key)) {
        errors.push(`"hours_json.${key}" is not a day; use mon, tue, wed, thu, fri, sat, sun`);
        continue;
      }
      const ok =
        Array.isArray(value) &&
        value.every(
          (p) => Array.isArray(p) && p.length === 2 && p.every((t) => typeof t === 'string' && TIME.test(t)),
        );
      if (!ok) errors.push(`"hours_json.${key}" must look like [["11:00","22:00"]] (24-hour times), or [] for closed`);
    }
  }
  const hours_json =
    typeof hours === 'object' && hours !== null && Object.keys(hours).length > 0
      ? { timezone: 'America/Chicago', ...(hours as Record<string, unknown>) }
      : {};

  const dedupe = r.dedupe_hours ?? 12;
  if (!Number.isInteger(dedupe) || (dedupe as number) < 1 || (dedupe as number) > 720) {
    errors.push('"dedupe_hours" must be a whole number from 1 to 720');
  }

  const bool = (key: string, fallback: boolean): boolean => {
    const v = r[key];
    if (v === undefined) return fallback;
    if (typeof v !== 'boolean') errors.push(`"${key}" must be true or false (no quotes)`);
    return v === true;
  };
  const voicemail_enabled = bool('voicemail_enabled', false);
  const landline_check_enabled = bool('landline_check_enabled', false);
  const active = bool('active', true);

  const messaging_service_sid = str('messaging_service_sid', false) ?? null;
  if (messaging_service_sid && !/^MG[0-9a-f]{32}$/.test(messaging_service_sid)) {
    errors.push('"messaging_service_sid" must look like MG followed by 32 letters/numbers (from the Twilio console)');
  }

  const greeting_text = str('greeting_text', false);
  const sms_template = str('sms_template', false);
  const closed_message = str('closed_message', false);

  const known = new Set([
    'slug', 'name', 'twilio_number', 'order_url', 'owner_name', 'owner_cell', 'messaging_service_sid', 'greeting_text',
    'sms_template', 'closed_message', 'hours_json', 'dedupe_hours', 'voicemail_enabled',
    'landline_check_enabled', 'active',
  ]);
  for (const key of Object.keys(r)) {
    if (!known.has(key) && !key.startsWith('_')) errors.push(`unknown field "${key}" (typo?)`);
  }

  if (errors.length > 0) {
    throw new Error(`${label}${slug ? ` (${slug})` : ''}:\n  - ${errors.join('\n  - ')}`);
  }

  return {
    slug: slug!,
    name: name!,
    twilio_number: twilio_number!,
    order_url: order_url!,
    owner_name: str('owner_name', false) ?? null,
    messaging_service_sid,
    owner_cell,
    greeting_text,
    sms_template,
    closed_message,
    hours_json,
    dedupe_hours: dedupe as number,
    voicemail_enabled,
    landline_check_enabled,
    active,
  };
}
