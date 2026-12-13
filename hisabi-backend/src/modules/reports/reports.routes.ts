import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { objectIdParamsSchema } from '../people/people.schema.js';
import * as reportsController from './reports.controller.js';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.get(
  '/monthly',
  validate({ query: reportsController.monthlyQuerySchema }),
  reportsController.monthly,
);
reportsRouter.get('/six-months', reportsController.sixMonths);
reportsRouter.get(
  '/person/:id/statement',
  validate({ params: objectIdParamsSchema, query: reportsController.statementQuerySchema }),
  reportsController.personStatement,
);
