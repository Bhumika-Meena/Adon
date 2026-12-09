import type { NextFunction, Request, Response } from 'express';
import type { CreateEventInput, ListEventsQuery, UpdateEventInput } from './events.schema';
import {
  createOrganizationEvent,
  deleteOrganizationEvent,
  getOrganizationEventById,
  listOrganizationEvents,
  updateOrganizationEvent,
} from './events.service';

export async function handleListEvents(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const events = await listOrganizationEvents(
      req.organization!.organizationId,
      (req.validatedQuery as ListEventsQuery) ?? { timeframe: 'all' }
    );
    res.status(200).json({ success: true, data: { events } });
  } catch (error) {
    next(error);
  }
}

export async function handleCreateEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await createOrganizationEvent(
      req.organization!.organizationId,
      req.body as CreateEventInput
    );
    res.status(201).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function handleGetEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await getOrganizationEventById(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await updateOrganizationEvent(
      req.organization!.organizationId,
      req.params.eventId!,
      req.body as UpdateEventInput
    );
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function handleDeleteEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await deleteOrganizationEvent(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
