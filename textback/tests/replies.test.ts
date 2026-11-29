import { describe, expect, it } from 'vitest';
import { keywordType } from '../../lib/textback/keywords';
import { AUTO_REPLY_TEMPLATE, ownerForwardText } from '../../lib/textback/replies';
import { isNewerStatus } from '../../lib/textback/status';
import { formatDuration, voicemailNoticeText } from '../../lib/textback/voicemail';
import { countSegments, renderTemplate } from '../../lib/textback/templates';

describe('keywordType', () => {
  it.each(['STOP', 'stop', ' Stop. ', 'UNSUBSCRIBE', 'end', 'Quit', 'STOPALL', 'revoke', 'OPTOUT', 'cancel'])(
    '%s is an opt-out',
    (b) => expect(keywordType(b)).toBe('STOP'),
  );
  it.each(['START', 'unstop', 'Yes'])('%s is an opt-in', (b) => expect(keywordType(b)).toBe('START'));
  it.each(['HELP', 'info'])('%s is help', (b) => expect(keywordType(b)).toBe('HELP'));
  it('ignores keywords inside a sentence', () => {
    expect(keywordType("Can't stop thinking about your biryani")).toBeNull();
    expect(keywordType('yes do you have parking?')).toBeNull();
    expect(keywordType('')).toBeNull();
  });
  it("trusts Twilio's OptOutType first", () => {
    expect(keywordType('please remove me', 'STOP')).toBe('STOP');
    expect(keywordType('STOP', 'START')).toBe('START');
  });
});

describe('ownerForwardText', () => {
  it('starts with the required prefix and the full number', () => {
    expect(ownerForwardText('+13125550123', 'Are you open Friday?')).toBe(
      '[Customer reply via text-back] +13125550123: Are you open Friday?',
    );
  });
  it('trims very long messages to 1600 characters', () => {
    const t = ownerForwardText('+13125550123', 'x'.repeat(2000));
    expect(t.length).toBe(1600);
    expect(t.endsWith('...')).toBe(true);
  });
});

describe('auto-reply', () => {
  it('renders and fits one segment with a short order link', () => {
    const text = renderTemplate(AUTO_REPLY_TEMPLATE, {
      name: 'X', slug: 'x', order_url: 'https://order.example.com/sabri', hours_json: {},
    });
    expect(text).toBe('Thanks! The team will get back to you shortly. To order now: https://order.example.com/sabri');
    expect(countSegments(text).segments).toBe(1);
  });
});

describe('isNewerStatus', () => {
  it('moves forward', () => {
    expect(isNewerStatus('queued', 'sent')).toBe(true);
    expect(isNewerStatus('sent', 'delivered')).toBe(true);
    expect(isNewerStatus('sent', 'undelivered')).toBe(true);
  });
  it('never goes backwards when callbacks arrive out of order', () => {
    expect(isNewerStatus('delivered', 'sent')).toBe(false);
    expect(isNewerStatus('failed', 'sending')).toBe(false);
  });
});

describe('voicemail notice', () => {
  it('formats durations', () => {
    expect(formatDuration(45)).toBe('0:45');
    expect(formatDuration(120)).toBe('2:00');
    expect(formatDuration(61.4)).toBe('1:01');
  });
  it('builds the owner text', () => {
    expect(voicemailNoticeText('Sabri Nihari', '+13125550123', 45, 'https://x.test/v/abc')).toBe(
      '[Voicemail via text-back] Sabri Nihari: +13125550123 left a 0:45 message. Listen: https://x.test/v/abc',
    );
    expect(voicemailNoticeText('S', null, 5, 'L')).toContain('A caller with hidden caller ID');
  });
});
