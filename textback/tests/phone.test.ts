import { describe, expect, it } from 'vitest';
import { isE164, maskPhone, toE164 } from '../../lib/textback/phone';

describe('toE164', () => {
  it.each([
    ['(312) 555-0123', '+13125550123'],
    ['312-555-0123', '+13125550123'],
    ['312.555.0123', '+13125550123'],
    ['1 312 555 0123', '+13125550123'],
    ['+1 (312) 555-0123', '+13125550123'],
    ['  3125550123  ', '+13125550123'],
    ['+44 20 7946 0958', '+442079460958'],
  ])('normalizes %s', (input, expected) => {
    expect(toE164(input)).toBe(expected);
  });

  it.each([
    [''],
    ['anonymous'],
    ['Restricted'],
    ['555-0123'], // too short
    ['(012) 555-0123'], // US area code can't start with 0
    ['(312) 155-0123'], // US exchange can't start with 1
    ['+1312555012'], // +1 with only 9 digits
  ])('rejects %s', (input) => {
    expect(toE164(input)).toBeNull();
  });

  it('handles null and undefined', () => {
    expect(toE164(null)).toBeNull();
    expect(toE164(undefined)).toBeNull();
  });
});

describe('isE164', () => {
  it('accepts E.164 and rejects formatted numbers', () => {
    expect(isE164('+13125550123')).toBe(true);
    expect(isE164('3125550123')).toBe(false);
    expect(isE164('+1 312 555 0123')).toBe(false);
    expect(isE164(null)).toBe(false);
  });
});

describe('maskPhone', () => {
  it('shows only the last 4 digits', () => {
    expect(maskPhone('+13125550123')).toBe('***0123');
    expect(maskPhone(null)).toBe('(none)');
    expect(maskPhone('12')).toBe('***');
  });
});
