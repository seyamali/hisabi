import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { AppError } from '../../utils/AppError.js';
import * as reportsService from './reports.service.js';

export const monthlyQuerySchema = z
  .object({
    month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    monthNumber: z.coerce.number().int().min(1).max(12).optional(),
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
    const monthParam = typeof req.query['month'] === 'string' ? req.query['month'] : undefined;
    let year = Number(req.query['year'] ?? now.getUTCFullYear());
    let month = Number(req.query['monthNumber'] ?? now.getUTCMonth() + 1);
    if (monthParam) {
      const [parsedYear, parsedMonth] = monthParam.split('-').map(Number);
      if (parsedYear !== undefined) year = parsedYear;
      if (parsedMonth !== undefined) month = parsedMonth;
    }
    const data = await reportsService.getMonthlyReport(req.userId, year, month);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

export async function sixMonths(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    res.status(200).json(await reportsService.getSixMonthReport(req.userId));
  } catch (err) {
    next(err);
  }
}

export const statementQuerySchema = z
  .object({
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
  })
  .strict();

export async function personStatement(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    const from = typeof req.query['from'] === 'string' ? req.query['from'] : undefined;
    const to = typeof req.query['to'] === 'string' ? req.query['to'] : undefined;
    const data = await reportsService.getPersonStatement(
      req.userId,
      String(req.params['id']),
      from,
      to,
    );
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}
