import { z } from 'zod';

export const createRepaymentSchema = z
  .object({
    amount: z.number().int('Amount must be integer paisa').positive('Amount must be > 0'),
    paymentDate: z.string().datetime({ offset: true }).or(z.string().date()),
    paymentMethod: z.enum(['CASH', 'BANK', 'BKASH', 'NAGAD', 'OTHER']),
    note: z.string().trim().max(300).optional(),
  })
  .strict();

export const voidRepaymentSchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export type CreateRepaymentInput = z.infer<typeof createRepaymentSchema>;
export type VoidRepaymentInput = z.infer<typeof voidRepaymentSchema>;
