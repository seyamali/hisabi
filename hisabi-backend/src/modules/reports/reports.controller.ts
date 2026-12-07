import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { AppError } from '../../utils/AppError.js';
import * as reportsService from './reports.service.js';

export const monthlyQuerySchema = z
  .object({
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
  })
  .strict();

export async function monthly(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    const now = new Date();
    const year = Number(req.query['year'] ?? now.getUTCFullYear());
    const month = Number(req.query['month'] ?? now.getUTCMonth() + 1);
    const data = await reportsService.getMonthlyReport(req.userId, year, month);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}
