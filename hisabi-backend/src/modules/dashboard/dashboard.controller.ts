import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { AppError } from '../../utils/AppError.js';
import * as dashboardService from './dashboard.service.js';

export const upcomingQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(90).default(14),
  })
  .strict();

export async function summary(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const data = await dashboardService.getDashboardSummary(req.userId);
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

export async function upcoming(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const days = Number(req.query['days'] ?? 14);
    const items = await dashboardService.getDashboardUpcoming(req.userId, days);
    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
}

export async function overdue(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    const people = await dashboardService.getDashboardOverdue(req.userId);
    res.status(200).json({
      items: people.map((person) => ({
        id: String(person._id),
        name: person.name,
        phone: person.phone ?? '',
        type: person.type,
        balance: person.balance,
        dueDate: person.dueDate?.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
}
