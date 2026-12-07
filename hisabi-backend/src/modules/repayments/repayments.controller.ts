import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { AppError } from '../../utils/AppError.js';
import * as repaymentsService from './repayments.service.js';

function getUserId(req: AuthenticatedRequest): string {
  if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  return req.userId;
}

export async function listByLoan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const items = await repaymentsService.listRepaymentsForLoan(
      getUserId(req),
      String(req.params['id']),
    );
    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
}

export async function create(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await repaymentsService.addRepayment(
      getUserId(req),
      String(req.params['id']),
      req.body,
    );
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function voidOne(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await repaymentsService.voidRepayment(
      getUserId(req),
      String(req.params['id']),
      req.body?.reason,
    );
    res.status(200).json({ message: 'Repayment voided' });
  } catch (err) {
    next(err);
  }
}

export async function removeOne(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await repaymentsService.deleteRepayment(getUserId(req), String(req.params['id']));
    res.status(200).json({ message: 'Repayment deleted' });
  } catch (err) {
    next(err);
  }
}
