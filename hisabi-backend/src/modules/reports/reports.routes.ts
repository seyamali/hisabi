import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as reportsController from './reports.controller.js';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.get(
  '/monthly',
  validate({ query: reportsController.monthlyQuerySchema }),
  reportsController.monthly,
);
