/**
 * Filling in message templates and counting SMS segments.
 */
import { formatHours } from './hours';

const SITE = 'https://www.chicagohalalrestaurants.com';

/** The restaurant's page on ChicagoHalalRestaurants.com, tagged for Google Analytics. */
export function listingUrl(slug: string): string {
  const s = encodeURIComponent(slug);
  return `${SITE}/${s}?utm_source=textback&utm_medium=sms&utm_campaign=${s}`;
}

export interface TemplateValues {
  name: string;
  slug: string;
  order_url: string;
  hours_json: Record<string, unknown>;
}

/**
 * Replaces {Restaurant}, {order_url}, {listing_url} and {hours}.
 * Any other {word} is left exactly as written, so a typo is easy to spot.
 */
export function renderTemplate(template: string, r: TemplateValues): string {
  const values: Record<string, string> = {
    Restaurant: r.name,
    order_url: r.order_url,
    listing_url: listingUrl(r.slug),
    hours: formatHours(r.hours_json) || 'see our page',
  };
  return template.replace(/\{(Restaurant|order_url|listing_url|hours)\}/g, (_, key: string) => values[key]);
}

// --- SMS segment counting -------------------------------------------------
// Texts are billed per "segment". With plain characters (the GSM-7 set) one
// segment holds 160 characters, or 153 each when a text is split. A single
// character outside that set (an emoji, curly quotes ’ “ ”, Arabic script)
// switches the whole text to UCS-2: 70 per segment, or 67 each when split.
// Some GSM-7 characters, including | ^ { } [ ] ~ \ and €, count as 2.

const GSM7_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?' +
  '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM7_EXTENDED = '^{}\\[~]|€\f';

export interface SegmentInfo {
  encoding: 'GSM-7' | 'UCS-2';
  /** Length as the phone network counts it (extended GSM characters count 2). */
  units: number;
  segments: number;
  /** Characters that forced UCS-2, if any. */
  nonGsmChars: string[];
}

export function countSegments(text: string): SegmentInfo {
  let units = 0;
  const nonGsm = new Set<string>();
  for (const ch of text) {
    if (GSM7_BASIC.includes(ch)) units += 1;
    else if (GSM7_EXTENDED.includes(ch)) units += 2;
    else nonGsm.add(ch);
  }
  if (nonGsm.size === 0) {
    return { encoding: 'GSM-7', units, segments: units <= 160 ? 1 : Math.ceil(units / 153), nonGsmChars: [] };
  }
  // UCS-2 counts UTF-16 code units (most emoji count 2).
  const u = text.length;
  return { encoding: 'UCS-2', units: u, segments: u <= 70 ? 1 : Math.ceil(u / 67), nonGsmChars: [...nonGsm] };
}
