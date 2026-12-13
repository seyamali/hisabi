import { z } from 'zod';

export const createEntrySchema = z
  .object({
    gave: z.number().int().nonnegative().optional(),
    received: z.number().int().nonnegative().optional(),
    note: z.string().trim().max(500).optional(),
    date: z.string().datetime({ offset: true }).optional(),
    dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict();

export const updateEntrySchema = z
  .object({
    gave: z.number().int().nonnegative().optional(),
    received: z.number().int().nonnegative().optional(),
    note: z.string().trim().max(500).nullable().optional(),
    date: z.string().datetime({ offset: true }).optional(),
    dueDate: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict();

export type CreateEntryInput = z.infer<typeof createEntrySchema>;
export type UpdateEntryInput = z.infer<typeof updateEntrySchema>;
