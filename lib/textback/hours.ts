/**
 * Opening hours: "is the restaurant open right now?" and a short
 * human-readable version for the {hours} placeholder.
 *
 * hours_json shape (24-hour times, local to "timezone"):
 *   {"timezone":"America/Chicago",
 *    "mon":[["11:00","22:00"]], "tue":[], ..., "sat":[["11:00","02:00"]]}
 * - [] means closed that day.
 * - A close time at or before the open time (["11:00","02:00"]) means the
 *   restaurant stays open past midnight into the next day.
 * - "00:00" as a close time means midnight.
 * - {} (no days at all) means hours are unknown: treated as always open.
 */

export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
type Day = (typeof DAYS)[number];
type Ranges = [string, string][];

const DAY_LABEL: Record<Day, string> = {
  sun: 'Sun', mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat',
};

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function rangesFor(hours: Record<string, unknown>, day: Day): Ranges {
  const v = hours[day];
  return Array.isArray(v) ? (v as Ranges) : [];
}

function hasAnyDay(hours: Record<string, unknown>): boolean {
  return DAYS.some((d) => d in hours);
}

/** Day of week and minutes since midnight for `now`, in the given time zone. */
export function localTime(now: Date, timeZone: string): { day: Day; minute: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const day = get('weekday').toLowerCase().slice(0, 3) as Day;
  return { day, minute: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** True if the restaurant is open at `now`. Unknown hours count as open. */
export function isOpenAt(hours: Record<string, unknown>, now: Date): boolean {
  if (!hasAnyDay(hours)) return true;
  const tz = typeof hours.timezone === 'string' ? hours.timezone : 'America/Chicago';
  const { day, minute } = localTime(now, tz);
  const today = DAYS.indexOf(day);
  const yesterday = DAYS[(today + 6) % 7];

  // Today's ranges.
  for (const [open, close] of rangesFor(hours, day)) {
    const o = minutes(open);
    const c = minutes(close);
    if (c > o) {
      if (minute >= o && minute < c) return true;
    } else if (minute >= o) {
      return true; // open past midnight; we're in the before-midnight part
    }
  }
  // Yesterday's ranges that run past midnight into today.
  for (const [open, close] of rangesFor(hours, yesterday)) {
    const o = minutes(open);
    const c = minutes(close);
    if (c <= o && minute < c) return true;
  }
  return false;
}

/** "14:30" -> "2:30pm", "11:00" -> "11am", "00:00" -> "12am" */
function shortTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''}${suffix}`;
}

/**
 * Short hours text for the {hours} placeholder, grouping days with the same
 * hours: "Mon-Thu 11am-10pm, Fri 11am-1pm & 2:30pm-11:30pm, Sun closed".
 * Returns "" when hours are unknown.
 */
export function formatHours(hours: Record<string, unknown>): string {
  if (!hasAnyDay(hours)) return '';
  const order: Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const text = (d: Day) => {
    const r = rangesFor(hours, d);
    return r.length === 0 ? 'closed' : r.map(([o, c]) => `${shortTime(o)}-${shortTime(c)}`).join(' & ');
  };
  const groups: { from: Day; to: Day; text: string }[] = [];
  for (const d of order) {
    const t = text(d);
    const last = groups[groups.length - 1];
    if (last && last.text === t) last.to = d;
    else groups.push({ from: d, to: d, text: t });
  }
  return groups
    .map((g) => `${DAY_LABEL[g.from]}${g.from === g.to ? '' : '-' + DAY_LABEL[g.to]} ${g.text}`)
    .join(', ');
}
