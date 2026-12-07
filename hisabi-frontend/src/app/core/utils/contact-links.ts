import { normalizeBdPhone } from './phone';

export function buildSmsUrl(phone: string, message: string): string {
  const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const sep = isIos ? '&' : '?';
  return `sms:${normalizeBdPhone(phone)}${sep}body=${encodeURIComponent(message)}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const number = normalizeBdPhone(phone).replace('+', '');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
