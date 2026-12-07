import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { AppError } from '../../utils/AppError.js';
import * as loansService from './loans.service.js';
import { listLoansQuerySchema } from './loans.schema.js';

function getUserId(req: AuthenticatedRequest): string {
  if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  return req.userId;
}

export async function list(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = listLoansQuerySchema.parse(req.query);
    const data = await loansService.listLoans(getUserId(req), parsed);
    res.status(200).json(data);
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
    const loan = await loansService.createLoan(getUserId(req), req.body);
    res.status(201).json({ loan });
  } catch (err) {
    next(err);
  }
}

export async function detail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await loansService.getLoanDetail(getUserId(req), String(req.params['id']));
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

export async function update(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await loansService.updateLoan(
      getUserId(req),
      String(req.params['id']),
      req.body,
    );
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

export async function cancel(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await loansService.cancelLoan(
      getUserId(req),
      String(req.params['id']),
      req.body?.reason,
    );
    res.status(200).json({ message: 'Loan cancelled' });
  } catch (err) {
    next(err);
  }
}

export async function remove(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await loansService.deleteLoan(getUserId(req), String(req.params['id']));
    res.status(200).json({ message: 'Loan and its repayments deleted' });
  } catch (err) {
    next(err);
  }
}
