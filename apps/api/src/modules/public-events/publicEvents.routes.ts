import { Router } from 'express';
import { z } from 'zod';
import { validateParams } from '../../middleware/validate';
import { handleGetPublicEventBySlug } from './publicEvents.controller';

const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(80),
});

export function createPublicEventsRouter(): Router {
  const router = Router();
  router.get('/:slug', validateParams(slugParamSchema), handleGetPublicEventBySlug);
  return router;
}
