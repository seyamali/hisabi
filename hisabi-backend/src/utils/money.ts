import { AppError } from './AppError.js';

export function assertIntegerPaisa(value: number, field = 'amount'): number {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `${field} must be a positive integer in paisa`);
  }
  return value;
}

export function sumPaisa(values: number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}
