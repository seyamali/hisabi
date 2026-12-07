import { AbstractControl, ValidationErrors } from '@angular/forms';

// 017XXXXXXXX | 8801XXXXXXXXX | +8801XXXXXXXXX -> +8801XXXXXXXXX
export function normalizeBdPhone(raw: string): string {
  const p = raw.replace(/[^\d+]/g, '');
  if (p.startsWith('+880')) return p;
  if (p.startsWith('880')) return '+' + p;
  if (p.startsWith('0')) return '+88' + p;
  return '+880' + p;
}

export const isValidBdPhone = (raw: string): boolean =>
  /^\+8801[3-9]\d{8}$/.test(normalizeBdPhone(raw));

export function bdPhoneValidator(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value.trim() : '';
  if (!value) return null;
  return isValidBdPhone(value) ? null : { invalidBdPhone: true };
}
