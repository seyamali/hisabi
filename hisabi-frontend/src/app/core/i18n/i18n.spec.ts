import { describe, expect, it } from 'vitest';
import { toAsciiDigits, toBanglaDigits } from './digits';
import { formatDateI18n, formatTakaI18n } from './format';

describe('digits & formatters', () => {
  it('converts between Bangla and ASCII digits', () => {
    expect(toAsciiDigits('০১৭১২৩৪৫৬৭৮')).toBe('01712345678');
    expect(toBanglaDigits('01712345678')).toBe('০১৭১২৩৪৫৬৭৮');
  });

  it('formats BDT paisa in English and Bangla', () => {
    expect(formatTakaI18n(700000, 'en')).toBe('৳7,000');
    expect(formatTakaI18n(700000, 'bn')).toBe('৳৭,০০০');
  });

  it('formats dates in Asia/Dhaka for English and Bangla', () => {
    expect(formatDateI18n('2026-12-20T00:00:00.000Z', 'en', 'long')).toContain('2026');
    expect(formatDateI18n('2026-12-20T00:00:00.000Z', 'bn', 'long')).toBe('২০ ডিসেম্বর ২০২৬');
  });
});
