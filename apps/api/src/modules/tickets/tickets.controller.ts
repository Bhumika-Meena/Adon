import type { NextFunction, Request, Response } from 'express';
import type { CreateTicketInput, UpdateTicketInput } from './tickets.schema';
import {
  createEventTicket,
  deleteEventTicket,
  listEventTickets,
  updateEventTicket,
} from './tickets.service';

export async function handleListTickets(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tickets = await listEventTickets(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: { tickets } });
  } catch (error) {
    next(error);
  }
}

export async function handleCreateTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await createEventTicket(
      req.organization!.organizationId,
      req.params.eventId!,
      req.body as CreateTicketInput
    );
    res.status(201).json({ success: true, data: { ticket } });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const ticket = await updateEventTicket(
      req.organization!.organizationId,
      req.params.eventId!,
      req.params.ticketId!,
      req.body as UpdateTicketInput
    );
    res.status(200).json({ success: true, data: { ticket } });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteTicket(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await deleteEventTicket(
      req.organization!.organizationId,
      req.params.eventId!,
      req.params.ticketId!
    );
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
