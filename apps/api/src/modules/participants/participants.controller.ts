import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler';
import type { ListParticipantsQuery, ParticipantFilterQuery } from './participants.schema';
import {
  exportEventParticipantsCsv,
  getEventParticipantDetail,
  listEventParticipants,
} from './participants.service';

export async function handleListEventParticipants(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.organization) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
    }

    const { eventId } = req.params as { eventId: string };
    const query = req.validatedQuery as ListParticipantsQuery;
    const data = await listEventParticipants(req.organization.organizationId, eventId, query);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetEventParticipantDetail(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.organization) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
    }

    const { eventId, registrationId } = req.params as { eventId: string; registrationId: string };
    const data = await getEventParticipantDetail(
      req.organization.organizationId,
      eventId,
      registrationId
    );

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
}

export async function handleExportEventParticipantsCsv(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.organization) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
    }

    const { eventId } = req.params as { eventId: string };
    const filters = req.validatedQuery as ParticipantFilterQuery;

    await exportEventParticipantsCsv(
      req.organization.organizationId,
      eventId,
      filters,
      {
        onStart: (filename) => {
          res.status(200);
          res.setHeader('Content-Type', 'text/csv; charset=utf-8');
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('X-Content-Type-Options', 'nosniff');
        },
        write: (chunk) => {
          res.write(chunk);
        },
      }
    );

    res.end();
  } catch (error) {
    next(error);
  }
}
