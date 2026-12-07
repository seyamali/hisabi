export interface PhoneContactEntry {
  name: string;
  phone: string;
}

function unescapeVCardValue(value: string): string {
  return value
    .replace(/\\n/gi, ' ')
    .replace(/\\([\\,;:])/g, '$1')
    .trim();
}

export function parseVCardContacts(contents: string): PhoneContactEntry[] {
  const unfolded = contents.replace(/\r?\n[ \t]/g, '');
  const cards = unfolded.match(/BEGIN:VCARD[\s\S]*?END:VCARD/gi) ?? [];

  return cards.flatMap((card) => {
    let formattedName = '';
    let structuredName = '';
    let phone = '';

    for (const line of card.split(/\r?\n/)) {
      const separator = line.indexOf(':');
      if (separator < 0) continue;

      const property = line
        .slice(0, separator)
        .split(';', 1)[0]
        .split('.')
        .at(-1)
        ?.toUpperCase();
      const value = unescapeVCardValue(line.slice(separator + 1));

      if (property === 'FN' && !formattedName) formattedName = value;
      if (property === 'N' && !structuredName) structuredName = value;
      if (property === 'TEL' && !phone) phone = value;
    }

    const nameParts = structuredName.split(';');
    const name = formattedName ||
      [nameParts[3], nameParts[1], nameParts[2], nameParts[0], nameParts[4]]
        .map((part) => unescapeVCardValue(part ?? ''))
        .filter(Boolean)
        .join(' ');

    return name || phone ? [{ name, phone }] : [];
  });
}

export function toBdPhoneInputValue(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('880')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}