import { describe, expect, it } from 'vitest';
import { checkCaller, withinDedupeWindow } from '../../lib/textback/caller';

describe('checkCaller', () => {
  it('accepts a normal US caller', () => {
    expect(checkCaller('+13125550123')).toEqual({ ok: true, phone: '+13125550123' });
  });
  it.each(['+266696687', '+7378742833', '+2562533', '+8656696', '+86282452253', '+464', 'anonymous', 'Restricted'])(
    'treats %s as blocked caller ID',
    (from) => {
      expect(checkCaller(from)).toEqual({ ok: false, reason: 'blocked' });
    },
  );
  it('treats a missing From as missing', () => {
    expect(checkCaller('')).toEqual({ ok: false, reason: 'missing' });
    expect(checkCaller(undefined)).toEqual({ ok: false, reason: 'missing' });
  });
  it('does not text outside US/Canada', () => {
    expect(checkCaller('+442079460958')).toEqual({ ok: false, reason: 'not_us_canada' });
  });
});

describe('withinDedupeWindow', () => {
  const now = new Date('2026-12-07T18:00:00Z');
  it('is false when never texted', () => {
    expect(withinDedupeWindow(null, now, 12)).toBe(false);
  });
  it('is true inside the window and false at or after it', () => {
    expect(withinDedupeWindow(new Date('2026-12-07T06:00:01Z'), now, 12)).toBe(true);
    expect(withinDedupeWindow(new Date('2026-12-07T06:00:00Z'), now, 12)).toBe(false);
    expect(withinDedupeWindow(new Date('2026-12-06T18:00:00Z'), now, 12)).toBe(false);
  });
  it('respects a custom window', () => {
    expect(withinDedupeWindow(new Date('2026-12-07T15:00:00Z'), now, 2)).toBe(false);
    expect(withinDedupeWindow(new Date('2026-12-07T17:00:00Z'), now, 2)).toBe(true);
  });
});
