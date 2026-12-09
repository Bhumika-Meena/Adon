import { Router } from 'express';
import { requireOrganizationAuth } from '../../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import { createEventTicketsRouter } from '../tickets/tickets.routes';
import { createEventAssetsRouter } from '../uploads/uploads.routes';
import {
  handleCreateEvent,
  handleDeleteEvent,
  handleGetEvent,
  handleListEvents,
  handleUpdateEvent,
} from './events.controller';
import {
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from './events.schema';

export function createEventsRouter(): Router {
  const router = Router();
  router.use(requireOrganizationAuth);

  router.get('/', validateQuery(listEventsQuerySchema), handleListEvents);
  router.post('/', validateBody(createEventSchema), handleCreateEvent);
  router.get('/:eventId', validateParams(eventIdParamSchema), handleGetEvent);
  router.patch(
    '/:eventId',
    validateParams(eventIdParamSchema),
    validateBody(updateEventSchema),
    handleUpdateEvent
  );
  router.delete('/:eventId', validateParams(eventIdParamSchema), handleDeleteEvent);
  router.use('/:eventId/assets', createEventAssetsRouter());
  router.use('/:eventId/tickets', createEventTicketsRouter());

  return router;
}
