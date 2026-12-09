import type { NextFunction, Request, Response } from 'express';
import type {
  CreateEventInput,
  ListEventsQuery,
  PublishEventInput,
  UpdateEventInput,
} from './events.schema';
import {
  cancelOrganizationEvent,
  closeOrganizationEventRegistration,
  createOrganizationEvent,
  deleteOrganizationEvent,
  getOrganizationEventById,
  listOrganizationEvents,
  publishOrganizationEvent,
  reopenOrganizationEventRegistration,
  unpublishOrganizationEvent,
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

export async function handlePublishEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await publishOrganizationEvent(
      req.organization!.organizationId,
      req.params.eventId!,
      (req.body as PublishEventInput) ?? {}
    );
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function handleUnpublishEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await unpublishOrganizationEvent(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function handleCloseRegistration(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await closeOrganizationEventRegistration(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function handleReopenRegistration(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await reopenOrganizationEventRegistration(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}

export async function handleCancelEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await cancelOrganizationEvent(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}
