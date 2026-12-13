import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { AppError } from '../../utils/AppError.js';
import * as peopleService from './people.service.js';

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
    const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;
    const type = req.query['type'] === 'CUSTOMER' || req.query['type'] === 'SUPPLIER'
      ? req.query['type']
      : undefined;
    const status = req.query['status'] === 'overdue'
      || req.query['status'] === 'upcoming'
      || req.query['status'] === 'settled'
      ? req.query['status']
      : 'all';
    const archived = req.query['archived'] === 'true';
    const data = await peopleService.listPeople(getUserId(req), {
      ...(search ? { search } : {}),
      ...(type ? { type } : {}),
      status,
      archived,
    });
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
    const person = await peopleService.createPerson(getUserId(req), req.body);
    res.status(201).json({ person });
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
    const data = await peopleService.getPersonById(getUserId(req), String(req.params['id']));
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
    const person = await peopleService.updatePerson(
      getUserId(req),
      String(req.params['id']),
      req.body,
    );
    res.status(200).json({ person });
  } catch (err) {
    next(err);
  }
}

export async function archive(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await peopleService.setPersonArchived(getUserId(req), String(req.params['id']), true);
    res.status(200).json({ message: 'Person archived' });
  } catch (err) {
    next(err);
  }
}

export async function restore(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await peopleService.setPersonArchived(getUserId(req), String(req.params['id']), false);
    res.status(200).json({ message: 'Person restored' });
  } catch (err) {
    next(err);
  }
}
