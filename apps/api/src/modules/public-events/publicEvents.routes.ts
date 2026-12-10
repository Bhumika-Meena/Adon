import { Router } from 'express';
import { z } from 'zod';
import { createPublicRegistrationRateLimiter } from '../../middleware/rateLimit';
import { validateBody, validateParams } from '../../middleware/validate';
import {
  handleGetPublicRegistrationConfirmation,
  handleSubmitPublicRegistration,
} from '../public-registrations/publicRegistrations.controller';
import {
  confirmationLookupParamsSchema,
  publicRegistrationParamsSchema,
  submitPublicRegistrationSchema,
} from '../public-registrations/publicRegistrations.schema';
import { handleGetPublicEventBySlug } from './publicEvents.controller';

const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(80),
});

export function createPublicEventsRouter(): Router {
  const router = Router();
  const registrationRateLimiter = createPublicRegistrationRateLimiter(40);
  const lookupRateLimiter = createPublicRegistrationRateLimiter(60);

  router.get('/:slug', validateParams(slugParamSchema), handleGetPublicEventBySlug);
  router.post(
    '/:slug/registrations',
    registrationRateLimiter,
    validateParams(publicRegistrationParamsSchema),
    validateBody(submitPublicRegistrationSchema),
    handleSubmitPublicRegistration
  );
  router.get(
    '/:slug/registrations/:registrationCode',
    lookupRateLimiter,
    validateParams(confirmationLookupParamsSchema),
    handleGetPublicRegistrationConfirmation
  );

  return router;
}
