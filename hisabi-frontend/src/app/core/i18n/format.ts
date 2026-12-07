import { toBanglaDigits } from './digits';

export type AppLang = 'en' | 'bn';

export const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const BN_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

export function formatTakaI18n(paisa: number, lang: AppLang): string {
  const locale = lang === 'bn' ? 'bn-BD' : 'en-BD';
  const formatted = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(paisa / 100);
  return '৳' + (lang === 'bn' ? toBanglaDigits(formatted) : formatted);
}

export function formatDateI18n(
  iso: string | Date,
  lang: AppLang,
  style: 'short' | 'long' = 'long',
): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (lang === 'en') {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: 'numeric',
      month: 'short',
      ...(style === 'long' ? { year: 'numeric' } : {}),
    }).format(date);
  }

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);

  const day = Number(parts.find((p) => p.type === 'day')?.value ?? 1);
  const monthIdx = Number(parts.find((p) => p.type === 'month')?.value ?? 1) - 1;
  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  const monthName = BN_MONTHS[monthIdx] ?? '';

  if (style === 'short') {
    return `${toBanglaDigits(day)} ${monthName}`;
  }
  return `${toBanglaDigits(day)} ${monthName} ${toBanglaDigits(year)}`;
}
