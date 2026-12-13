import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as dashboardController from './dashboard.controller.js';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get('/summary', dashboardController.summary);
dashboardRouter.get('/overdue', dashboardController.overdue);
dashboardRouter.get(
  '/upcoming',
  validate({ query: dashboardController.upcomingQuerySchema }),
  dashboardController.upcoming,
);
