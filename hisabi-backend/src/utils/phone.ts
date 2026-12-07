import { AppError } from './AppError.js';

const BD_PHONE_REGEX = /^\+8801[3-9]\d{8}$/;

/**
 * Normalizes a Bangladeshi phone number to E.164 format (+8801XXXXXXXXX).
 * Accepts 01XXXXXXXXX, 8801XXXXXXXXX, or +8801XXXXXXXXX.
 */
export function normalizeBdPhone(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '');
  let normalized: string;

  if (cleaned.startsWith('+880')) {
    normalized = cleaned;
  } else if (cleaned.startsWith('880')) {
    normalized = `+${cleaned}`;
  } else if (cleaned.startsWith('0')) {
    normalized = `+88${cleaned}`;
  } else {
    normalized = `+880${cleaned}`;
  }

  if (!BD_PHONE_REGEX.test(normalized)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid Bangladeshi phone number', [
      { field: 'phone', message: 'Must be a valid Bangladeshi mobile number (+8801[3-9]XXXXXXXX)' },
    ]);
  }

  return normalized;
}
