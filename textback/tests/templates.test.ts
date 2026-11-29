import { describe, expect, it } from 'vitest';
import { countSegments, listingUrl, renderTemplate } from '../../lib/textback/templates';

const DEFAULT_SMS =
  '{Restaurant}: Sorry we missed your call! Menu & order: {order_url} | Hours, photos & map: {listing_url} Reply STOP to opt out.';

const r = {
  name: 'Sabri Nihari',
  slug: 'sabri-nihari',
  order_url: 'https://order.example.com/sabri',
  hours_json: { mon: [['11:00', '22:00']], tue: [['11:00', '22:00']] } as Record<string, unknown>,
};

describe('listingUrl', () => {
  it('builds the tagged listing link', () => {
    expect(listingUrl('sabri-nihari')).toBe(
      'https://www.chicagohalalrestaurants.com/sabri-nihari?utm_source=textback&utm_medium=sms&utm_campaign=sabri-nihari',
    );
  });
});

describe('renderTemplate', () => {
  it('fills every placeholder', () => {
    expect(renderTemplate(DEFAULT_SMS, r)).toBe(
      'Sabri Nihari: Sorry we missed your call! Menu & order: https://order.example.com/sabri | ' +
        'Hours, photos & map: https://www.chicagohalalrestaurants.com/sabri-nihari?utm_source=textback&utm_medium=sms&utm_campaign=sabri-nihari ' +
        'Reply STOP to opt out.',
    );
  });

  it('fills {hours} and repeats placeholders', () => {
    expect(renderTemplate('{Restaurant} / {Restaurant}: {hours}', r)).toBe(
      'Sabri Nihari / Sabri Nihari: Mon-Tue 11am-10pm, Wed-Sun closed',
    );
  });

  it('says "see our page" when hours are unknown', () => {
    expect(renderTemplate('Hours: {hours}', { ...r, hours_json: {} })).toBe('Hours: see our page');
  });

  it('leaves unknown placeholders alone so typos are visible', () => {
    expect(renderTemplate('{Restuarant} {order_link}', r)).toBe('{Restuarant} {order_link}');
  });
});

describe('countSegments', () => {
  it('counts plain text as GSM-7', () => {
    expect(countSegments('a'.repeat(160))).toMatchObject({ encoding: 'GSM-7', units: 160, segments: 1 });
    expect(countSegments('a'.repeat(161))).toMatchObject({ segments: 2 });
    expect(countSegments('a'.repeat(306))).toMatchObject({ segments: 2 });
    expect(countSegments('a'.repeat(307))).toMatchObject({ segments: 3 });
  });

  it('counts | as two characters', () => {
    expect(countSegments('a|b').units).toBe(4);
  });

  it('switches to UCS-2 for curly apostrophes and emoji', () => {
    const curly = countSegments('We’re open');
    expect(curly.encoding).toBe('UCS-2');
    expect(curly.nonGsmChars).toEqual(['’']);
    expect(countSegments('x'.repeat(71) + '’').segments).toBe(2);
  });

  it('reports the default template length', () => {
    const info = countSegments(renderTemplate(DEFAULT_SMS, r));
    expect(info.encoding).toBe('GSM-7');
    expect(info.segments).toBe(2);
  });
});
