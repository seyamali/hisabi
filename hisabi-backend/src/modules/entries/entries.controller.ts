import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { AppError } from '../../utils/AppError.js';
import * as entriesService from './entries.service.js';

function getUserId(req: AuthenticatedRequest): string {
  if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  return req.userId;
}

export async function create(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await entriesService.createEntry(
      getUserId(req),
      String(req.params['id']),
      req.body,
    );
    res.status(201).json(data);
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
    const data = await entriesService.updateEntry(
      getUserId(req),
      String(req.params['id']),
      req.body,
    );
    res.status(200).json(data);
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
    await entriesService.deleteEntry(getUserId(req), String(req.params['id']));
    res.status(200).json({ message: 'Entry deleted' });
  } catch (err) {
    next(err);
  }
}
