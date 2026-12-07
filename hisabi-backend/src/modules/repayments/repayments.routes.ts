import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { objectIdParamsSchema } from '../people/people.schema.js';
import * as repaymentsController from './repayments.controller.js';
import { voidRepaymentSchema } from './repayments.schema.js';

export const repaymentsRouter = Router();

repaymentsRouter.use(requireAuth);

repaymentsRouter.post(
  '/:id/void',
  validate({ params: objectIdParamsSchema, body: voidRepaymentSchema }),
  repaymentsController.voidOne,
);
repaymentsRouter.delete(
  '/:id',
  validate({ params: objectIdParamsSchema }),
  repaymentsController.removeOne,
);
