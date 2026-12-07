import { z } from 'zod';

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');

export const createLoanSchema = z
  .object({
    personId: objectIdString.optional(),
    newPerson: z
      .object({
        name: z.string().trim().min(1, 'Name is required').max(100),
        phone: z.string().trim().optional(),
      })
      .strict()
      .optional(),
    type: z.enum(['GIVEN', 'TAKEN']),
    amount: z.number().int('Amount must be integer paisa').positive('Amount must be > 0'),
    loanDate: z.string().datetime({ offset: true }).or(z.string().date()),
    dueDate: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.personId) !== Boolean(d.newPerson), {
    message: 'Provide either personId or newPerson',
  });

export const updateLoanSchema = z
  .object({
    type: z.enum(['GIVEN', 'TAKEN']).optional(),
    amount: z.number().int('Amount must be integer paisa').positive('Amount must be > 0').optional(),
    loanDate: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
    dueDate: z.string().datetime({ offset: true }).or(z.string().date()).nullable().optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const cancelLoanSchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export const listLoansQuerySchema = z
  .object({
    type: z.enum(['GIVEN', 'TAKEN']).optional(),
    status: z.enum(['ACTIVE', 'PARTIAL', 'PAID', 'CANCELLED']).optional(),
    personId: objectIdString.optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    overdue: z.enum(['true', 'false']).optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: z.enum(['loanDate', '-loanDate', 'dueDate', '-dueDate', 'amount', '-amount']).default('-loanDate'),
  })
  .strict();

export type CreateLoanInput = z.infer<typeof createLoanSchema>;
export type UpdateLoanInput = z.infer<typeof updateLoanSchema>;
export type ListLoansQuery = z.infer<typeof listLoansQuerySchema>;
