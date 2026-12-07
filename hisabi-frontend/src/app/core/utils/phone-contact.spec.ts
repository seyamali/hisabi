import { describe, expect, it } from 'vitest';
import { parseVCardContacts, toBdPhoneInputValue } from './phone-contact';

describe('phone contact import', () => {
  it('parses multiple vCards and unfolds wrapped lines', () => {
    const contents = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:Ayesha Rahman',
      'TEL;TYPE=CELL:+8801712345678',
      'END:VCARD',
      'BEGIN:VCARD',
      'N:Khan;Samira;;;',
      'TEL;TYPE=CELL:01798765432',
      'END:VCARD',
    ].join('\r\n');

    expect(parseVCardContacts(contents)).toEqual([
      { name: 'Ayesha Rahman', phone: '+8801712345678' },
      { name: 'Samira Khan', phone: '01798765432' },
    ]);
  });

  it('formats Bangladeshi phone numbers for the loan form dial-code field', () => {
    expect(toBdPhoneInputValue('+880 1712-345678')).toBe('1712345678');
    expect(toBdPhoneInputValue('01712 345678')).toBe('1712345678');
  });
});