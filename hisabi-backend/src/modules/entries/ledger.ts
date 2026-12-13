import { AppError } from '../../utils/AppError.js';

export type LedgerStatus = 'SETTLED' | 'OVERDUE' | 'ACTIVE';

export function validateEntryAmounts(gave: number, received: number): void {
  if (gave < 0 || received < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Amounts must be non-negative');
  }
  const hasGave = gave > 0;
  const hasReceived = received > 0;
  if (hasGave === hasReceived) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Exactly one of gave or received must be positive',
      [{ field: 'amount', message: 'Fill either gave or received, not both' }],
    );
  }
}

export function deriveLedgerStatus(
  balance: number,
  dueDate: Date | undefined,
  today: Date,
): LedgerStatus {
  if (balance === 0) return 'SETTLED';
  if (dueDate && dueDate < today) return 'OVERDUE';
  return 'ACTIVE';
}

export function runningBalances(
  entries: Array<{ gave: number; received: number }>,
): number[] {
  let balance = 0;
  return entries.map((entry) => {
    balance += entry.gave - entry.received;
    return balance;
  });
}

export function entryBalanceDelta(gave: number, received: number): number {
  return gave - received;
}

export function entryEditDifference(
  oldGave: number,
  oldReceived: number,
  newGave: number,
  newReceived: number,
): number {
  return entryBalanceDelta(newGave, newReceived) - entryBalanceDelta(oldGave, oldReceived);
}

export function dueDateForBalance(
  balance: number,
  earliestEntryDueDate: Date | undefined,
): Date | undefined {
  return balance === 0 ? undefined : earliestEntryDueDate;
}
