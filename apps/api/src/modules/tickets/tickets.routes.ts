import { Router } from 'express';
import { validateBody, validateParams } from '../../middleware/validate';
import { eventIdParamSchema } from '../events/events.schema';
import {
  handleCreateTicket,
  handleDeleteTicket,
  handleListTickets,
  handleUpdateTicket,
} from './tickets.controller';
import { createTicketSchema, ticketParamsSchema, updateTicketSchema } from './tickets.schema';

export function createEventTicketsRouter(): Router {
  const router = Router({ mergeParams: true });

  router.get('/', validateParams(eventIdParamSchema), handleListTickets);
  router.post(
    '/',
    validateParams(eventIdParamSchema),
    validateBody(createTicketSchema),
    handleCreateTicket
  );
  router.patch(
    '/:ticketId',
    validateParams(ticketParamsSchema),
    validateBody(updateTicketSchema),
    handleUpdateTicket
  );
  router.delete('/:ticketId', validateParams(ticketParamsSchema), handleDeleteTicket);

  return router;
}
