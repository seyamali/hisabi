import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { objectIdParamsSchema } from '../people/people.schema.js';
import * as repaymentsController from '../repayments/repayments.controller.js';
import { createRepaymentSchema } from '../repayments/repayments.schema.js';
import * as loansController from './loans.controller.js';
import {
  cancelLoanSchema,
  createLoanSchema,
  listLoansQuerySchema,
  updateLoanSchema,
} from './loans.schema.js';

export const loansRouter = Router();

loansRouter.use(requireAuth);

loansRouter.get('/', validate({ query: listLoansQuerySchema }), loansController.list);
loansRouter.post('/', validate({ body: createLoanSchema }), loansController.create);
loansRouter.get('/:id', validate({ params: objectIdParamsSchema }), loansController.detail);
loansRouter.put(
  '/:id',
  validate({ params: objectIdParamsSchema, body: updateLoanSchema }),
  loansController.update,
);
loansRouter.delete(
  '/:id',
  validate({ params: objectIdParamsSchema }),
  loansController.remove,
);
loansRouter.post(
  '/:id/cancel',
  validate({ params: objectIdParamsSchema, body: cancelLoanSchema }),
  loansController.cancel,
);

// Loan-scoped repayment routes
loansRouter.get(
  '/:id/repayments',
  validate({ params: objectIdParamsSchema }),
  repaymentsController.listByLoan,
);
loansRouter.post(
  '/:id/repayments',
  validate({ params: objectIdParamsSchema, body: createRepaymentSchema }),
  repaymentsController.create,
);
