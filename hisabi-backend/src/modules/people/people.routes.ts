import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as peopleController from './people.controller.js';
import {
  createPersonSchema,
  listPeopleQuerySchema,
  objectIdParamsSchema,
  updatePersonSchema,
} from './people.schema.js';

export const peopleRouter = Router();

peopleRouter.use(requireAuth);

peopleRouter.get(
  '/',
  validate({ query: listPeopleQuerySchema }),
  peopleController.list,
);
peopleRouter.post(
  '/',
  validate({ body: createPersonSchema }),
  peopleController.create,
);
peopleRouter.get(
  '/:id',
  validate({ params: objectIdParamsSchema }),
  peopleController.detail,
);
peopleRouter.patch(
  '/:id',
  validate({ params: objectIdParamsSchema, body: updatePersonSchema }),
  peopleController.update,
);
peopleRouter.post(
  '/:id/archive',
  validate({ params: objectIdParamsSchema }),
  peopleController.archive,
);
peopleRouter.post(
  '/:id/restore',
  validate({ params: objectIdParamsSchema }),
  peopleController.restore,
);
