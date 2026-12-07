import { describe, expect, it } from 'vitest';
import { buildSmsUrl, buildWhatsAppUrl } from './contact-links';
import { renderTemplate } from './message-templates';
import { formatTaka, paisaToTaka, takaToPaisa } from './money';
import { isValidBdPhone, normalizeBdPhone } from './phone';

describe('core utils', () => {
  it('converts between taka and integer paisa', () => {
    expect(takaToPaisa(100.5)).toBe(10050);
    expect(paisaToTaka(10050)).toBe(100.5);
    expect(formatTaka(700000)).toBe('৳7,000');
  });

  it('normalizes and validates Bangladeshi phone numbers', () => {
    expect(normalizeBdPhone('01712345678')).toBe('+8801712345678');
    expect(normalizeBdPhone('8801712345678')).toBe('+8801712345678');
    expect(isValidBdPhone('01712345678')).toBe(true);
    expect(isValidBdPhone('01112345678')).toBe(false);
  });

  it('builds SMS and WhatsApp URLs', () => {
    expect(buildSmsUrl('01712345678', 'Hi')).toContain('sms:+8801712345678');
    expect(buildWhatsAppUrl('01712345678', 'Hi')).toBe('https://wa.me/8801712345678?text=Hi');
  });

  it('renders message templates with placeholders', () => {
    const msg = renderTemplate('GIVEN_REMINDER', 'en', {
      name: 'Rahim',
      outstandingPaisa: 700000,
      loanAmountPaisa: 1000000,
      dueDate: '2026-12-20T00:00:00.000Z',
    });
    expect(msg).toContain('Rahim');
    expect(msg).toContain('৳7,000');
  });
});
