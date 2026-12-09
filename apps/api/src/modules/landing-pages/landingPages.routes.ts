import { Router } from 'express';
import { validateBody, validateParams } from '../../middleware/validate';
import { eventIdParamSchema } from '../events/events.schema';
import { handleGetLandingPage, handleSaveLandingPage } from './landingPages.controller';
import { saveLandingPageSchema } from './landingPages.schema';

export function createEventLandingPageRouter(): Router {
  const router = Router({ mergeParams: true });

  router.get('/', validateParams(eventIdParamSchema), handleGetLandingPage);
  router.put(
    '/',
    validateParams(eventIdParamSchema),
    validateBody(saveLandingPageSchema),
    handleSaveLandingPage
  );

  return router;
}
