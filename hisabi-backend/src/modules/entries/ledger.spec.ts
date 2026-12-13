import { describe, expect, it } from 'vitest';
import {
  deriveLedgerStatus,
  dueDateForBalance,
  entryBalanceDelta,
  entryEditDifference,
  runningBalances,
  validateEntryAmounts,
} from './ledger.js';

describe('ledger helpers', () => {
  it('creates a positive balance for gave and negative balance for received', () => {
    expect(entryBalanceDelta(1000, 0)).toBe(1000);
    expect(entryBalanceDelta(0, 400)).toBe(-400);
  });

  it('requires exactly one positive amount', () => {
    expect(() => validateEntryAmounts(0, 0)).toThrow();
    expect(() => validateEntryAmounts(100, 100)).toThrow();
    expect(() => validateEntryAmounts(100, 0)).not.toThrow();
  });

  it('derives settled, overdue, and active statuses', () => {
    const today = new Date('2026-12-12T00:00:00.000+06:00');
    expect(deriveLedgerStatus(0, undefined, today)).toBe('SETTLED');
    expect(deriveLedgerStatus(100, new Date('2026-12-11T00:00:00.000+06:00'), today)).toBe('OVERDUE');
    expect(deriveLedgerStatus(100, undefined, today)).toBe('ACTIVE');
  });

  it('calculates running balances in ascending entry order', () => {
    expect(runningBalances([
      { gave: 1000, received: 0 },
      { gave: 0, received: 400 },
      { gave: 0, received: 600 },
    ])).toEqual([1000, 600, 0]);
  });

  it('calculates create, edit, and delete balance differences', () => {
    expect(entryBalanceDelta(500, 0)).toBe(500);
    expect(entryEditDifference(500, 0, 0, 200)).toBe(-700);
    expect(entryBalanceDelta(0, 200) * -1).toBe(200);
  });

  it('clears due date when balance is zero', () => {
    const dueDate = new Date('2026-12-20T00:00:00.000+06:00');
    expect(dueDateForBalance(0, dueDate)).toBeUndefined();
    expect(dueDateForBalance(-100, dueDate)).toBe(dueDate);
  });
});
