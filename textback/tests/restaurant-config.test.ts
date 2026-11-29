import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { validateRestaurant } from '../../lib/textback/restaurant-config';

const base = {
  slug: 'sabri-test',
  name: 'Sabri Test',
  twilio_number: '(312) 555-0100',
  order_url: 'https://order.example.com/x',
};

describe('validateRestaurant', () => {
  it('normalizes numbers and fills defaults', () => {
    const r = validateRestaurant({ ...base, owner_cell: '773-555-0101' });
    expect(r.twilio_number).toBe('+13125550100');
    expect(r.owner_cell).toBe('+17735550101');
    expect(r.dedupe_hours).toBe(12);
    expect(r.active).toBe(true);
    expect(r.voicemail_enabled).toBe(false);
    expect(r.landline_check_enabled).toBe(false);
    expect(r.greeting_text).toBeUndefined(); // database default will be used
    expect(r.hours_json).toEqual({});
  });

  it('adds America/Chicago when hours are given without a timezone', () => {
    const r = validateRestaurant({ ...base, hours_json: { mon: [['11:00', '22:00']] } });
    expect(r.hours_json).toEqual({ timezone: 'America/Chicago', mon: [['11:00', '22:00']] });
  });

  it('lists every problem at once', () => {
    expect(() =>
      validateRestaurant({
        slug: 'Bad Slug',
        name: '',
        twilio_number: 'abc',
        order_url: 'order.example.com',
        dedupe_hours: '12',
        active: 'yes',
        hours_json: { monday: [], tue: [['9am', '5pm']] },
        colour: 'red',
      }),
    ).toThrowError(
      /slug[\s\S]*name[\s\S]*twilio_number[\s\S]*order_url[\s\S]*monday[\s\S]*tue[\s\S]*dedupe_hours[\s\S]*active[\s\S]*colour/,
    );
  });

  it('accepts the example seed file', () => {
    const entries = JSON.parse(readFileSync('textback/db/seed/restaurants.example.json', 'utf8'));
    for (const e of entries) expect(() => validateRestaurant(e)).not.toThrow();
  });
});
