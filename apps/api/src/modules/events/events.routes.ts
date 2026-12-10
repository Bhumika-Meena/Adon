import { Router } from 'express';
import { requireOrganizationAuth } from '../../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import { createEventLandingPageRouter } from '../landing-pages/landingPages.routes';
import { createEventParticipantsRouter } from '../participants/participants.routes';
import { createEventRegistrationFormRouter } from '../registration-forms/registrationForms.routes';
import { createEventTicketsRouter } from '../tickets/tickets.routes';
import { createEventAssetsRouter } from '../uploads/uploads.routes';
import {
  handleCancelEvent,
  handleCloseRegistration,
  handleCreateEvent,
  handleDeleteEvent,
  handleGetEvent,
  handleListEvents,
  handlePublishEvent,
  handleReopenRegistration,
  handleUnpublishEvent,
  handleUpdateEvent,
} from './events.controller';
import {
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  publishEventSchema,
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
  router.post(
    '/:eventId/publish',
    validateParams(eventIdParamSchema),
    validateBody(publishEventSchema),
    handlePublishEvent
  );
  router.post('/:eventId/unpublish', validateParams(eventIdParamSchema), handleUnpublishEvent);
  router.post(
    '/:eventId/close-registration',
    validateParams(eventIdParamSchema),
    handleCloseRegistration
  );
  router.post(
    '/:eventId/reopen-registration',
    validateParams(eventIdParamSchema),
    handleReopenRegistration
  );
  router.post('/:eventId/cancel', validateParams(eventIdParamSchema), handleCancelEvent);
  router.use('/:eventId/assets', createEventAssetsRouter());
  router.use('/:eventId/tickets', createEventTicketsRouter());
  router.use('/:eventId/landing-page', createEventLandingPageRouter());
  router.use('/:eventId/registration-form', createEventRegistrationFormRouter());
  router.use('/:eventId/registrations', createEventParticipantsRouter());

  return router;
}
