import { Router } from 'express';
import { validateParams, validateQuery } from '../../middleware/validate';
import { eventIdParamSchema } from '../events/events.schema';
import {
  handleExportEventParticipantsCsv,
  handleGetEventParticipantDetail,
  handleListEventParticipants,
} from './participants.controller';
import {
  listParticipantsQuerySchema,
  participantFilterQuerySchema,
  registrationIdParamSchema,
} from './participants.schema';

export function createEventParticipantsRouter(): Router {
  const router = Router({ mergeParams: true });

  router.get(
    '/',
    validateParams(eventIdParamSchema),
    validateQuery(listParticipantsQuerySchema),
    handleListEventParticipants
  );

  router.get(
    '/export',
    validateParams(eventIdParamSchema),
    validateQuery(participantFilterQuerySchema),
    handleExportEventParticipantsCsv
  );

  router.get(
    '/:registrationId',
    validateParams(registrationIdParamSchema),
    handleGetEventParticipantDetail
  );

  return router;
}
