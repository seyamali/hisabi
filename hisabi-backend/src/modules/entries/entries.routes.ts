import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { objectIdParamsSchema } from '../people/people.schema.js';
import * as entriesController from './entries.controller.js';
import { createEntrySchema, updateEntrySchema } from './entries.schema.js';

export const entriesRouter = Router();

entriesRouter.use(requireAuth);
entriesRouter.patch(
  '/:id',
  validate({ params: objectIdParamsSchema, body: updateEntrySchema }),
  entriesController.update,
);
entriesRouter.delete(
  '/:id',
  validate({ params: objectIdParamsSchema }),
  entriesController.remove,
);

export const personEntriesRouter = Router();

personEntriesRouter.use(requireAuth);
personEntriesRouter.post(
  '/:id/entries',
  validate({ params: objectIdParamsSchema, body: createEntrySchema }),
  entriesController.create,
);
