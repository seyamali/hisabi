import { z } from 'zod';

export const createPersonSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    phone: z.string().trim().optional(),
    type: z.enum(['CUSTOMER', 'SUPPLIER']).default('CUSTOMER'),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const updatePersonSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100).optional(),
    phone: z.string().trim().nullable().optional(),
    type: z.enum(['CUSTOMER', 'SUPPLIER']).optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict();

export const listPeopleQuerySchema = z
  .object({
    search: z.string().trim().optional(),
    type: z.enum(['CUSTOMER', 'SUPPLIER']).optional(),
    status: z.enum(['all', 'overdue', 'upcoming', 'settled']).default('all'),
    archived: z.enum(['true', 'false']).default('false'),
  })
  .strict();

export const objectIdParamsSchema = z
  .object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID'),
  })
  .strict();

export type CreatePersonInput = z.infer<typeof createPersonSchema>;
export type UpdatePersonInput = z.infer<typeof updatePersonSchema>;
