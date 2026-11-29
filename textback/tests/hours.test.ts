import { describe, expect, it } from 'vitest';
import { formatHours, isOpenAt } from '../../lib/textback/hours';

// Chicago is UTC-6 in winter (CST) and UTC-5 in summer (CDT).
// 2026-12-07 is a Monday.
const chicago = (iso: string) => new Date(iso);

const hours = {
  timezone: 'America/Chicago',
  mon: [['11:00', '22:00']],
  tue: [],
  fri: [['11:00', '13:00'], ['14:30', '23:30']],
  sat: [['11:00', '02:00']],
  sun: [['12:00', '00:00']],
} as Record<string, unknown>;

describe('isOpenAt', () => {
  it('is open inside a normal range and closed outside', () => {
    expect(isOpenAt(hours, chicago('2026-12-07T12:00:00-06:00'))).toBe(true); // Mon noon
    expect(isOpenAt(hours, chicago('2026-12-07T10:59:00-06:00'))).toBe(false); // Mon 10:59
    expect(isOpenAt(hours, chicago('2026-12-07T22:00:00-06:00'))).toBe(false); // close time itself
  });

  it('treats an empty list as closed all day', () => {
    expect(isOpenAt(hours, chicago('2026-12-08T12:00:00-06:00'))).toBe(false); // Tue
  });

  it('treats a missing day as closed', () => {
    expect(isOpenAt(hours, chicago('2026-12-09T12:00:00-06:00'))).toBe(false); // Wed not listed
  });

  it('handles a split day (Friday prayer break)', () => {
    expect(isOpenAt(hours, chicago('2026-12-11T13:30:00-06:00'))).toBe(false);
    expect(isOpenAt(hours, chicago('2026-12-11T15:00:00-06:00'))).toBe(true);
  });

  it('handles hours past midnight', () => {
    expect(isOpenAt(hours, chicago('2026-12-12T23:59:00-06:00'))).toBe(true); // Sat 11:59pm
    expect(isOpenAt(hours, chicago('2026-12-13T01:30:00-06:00'))).toBe(true); // Sun 1:30am, from Sat
    expect(isOpenAt(hours, chicago('2026-12-13T02:00:00-06:00'))).toBe(false); // Sun 2am
  });

  it('treats a 00:00 close as midnight', () => {
    expect(isOpenAt(hours, chicago('2026-12-13T23:30:00-06:00'))).toBe(true); // Sun 11:30pm
    expect(isOpenAt(hours, chicago('2026-12-14T00:30:00-06:00'))).toBe(false); // Mon 12:30am
  });

  it('uses Chicago time, including daylight saving', () => {
    // 2026-07-06 is a Monday; 16:30 UTC = 11:30am CDT.
    expect(isOpenAt(hours, new Date('2026-07-06T16:30:00Z'))).toBe(true);
    // 16:30 UTC in December = 10:30am CST: not open yet.
    expect(isOpenAt(hours, new Date('2026-12-07T16:30:00Z'))).toBe(false);
  });

  it('treats unknown hours as open', () => {
    expect(isOpenAt({}, new Date())).toBe(true);
  });
});

describe('formatHours', () => {
  it('groups identical days and formats times', () => {
    expect(formatHours(hours)).toBe(
      'Mon 11am-10pm, Tue-Thu closed, Fri 11am-1pm & 2:30pm-11:30pm, Sat 11am-2am, Sun 12pm-12am',
    );
  });
  it('returns empty text for unknown hours', () => {
    expect(formatHours({})).toBe('');
  });
});
