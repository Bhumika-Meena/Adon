import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler';
import type {
  ListAdminAuditLogsQuery,
  ListAdminEventsQuery,
  ListAdminOrganizationsQuery,
  TakedownEventInput,
  UpdateOrganizationStatusInput,
} from './admin.schema';
import {
  getAdminEventDetail,
  getAdminOrganizationDetail,
  getAdminOverview,
  listAdminAuditLogs,
  listAdminEvents,
  listAdminOrganizations,
  takedownAdminEvent,
  updateAdminOrganizationStatus,
} from './admin.service';

export async function handleAdminOverview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator authentication required.');
    }

    const data = await getAdminOverview();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function handleListAdminOrganizations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator authentication required.');
    }

    const query = req.validatedQuery as ListAdminOrganizationsQuery;
    const data = await listAdminOrganizations(query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function handleGetAdminOrganizationDetail(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator authentication required.');
    }

    const { organizationId } = req.params as { organizationId: string };
    const data = await getAdminOrganizationDetail(organizationId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function handleUpdateAdminOrganizationStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator authentication required.');
    }

    const { organizationId } = req.params as { organizationId: string };
    const body = req.body as UpdateOrganizationStatusInput;
    const data = await updateAdminOrganizationStatus(req.admin.adminId, organizationId, body);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function handleListAdminEvents(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator authentication required.');
    }

    const query = req.validatedQuery as ListAdminEventsQuery;
    const data = await listAdminEvents(query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function handleGetAdminEventDetail(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator authentication required.');
    }

    const { eventId } = req.params as { eventId: string };
    const data = await getAdminEventDetail(eventId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function handleTakedownAdminEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator authentication required.');
    }

    const { eventId } = req.params as { eventId: string };
    const body = req.body as TakedownEventInput;
    const data = await takedownAdminEvent(req.admin.adminId, eventId, body);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function handleListAdminAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator authentication required.');
    }

    const query = req.validatedQuery as ListAdminAuditLogsQuery;
    const data = await listAdminAuditLogs(query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
