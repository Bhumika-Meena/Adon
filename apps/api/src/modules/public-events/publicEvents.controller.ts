import type { NextFunction, Request, Response } from 'express';
import { getPublishedEventBySlug } from './publicEvents.service';

export async function handleGetPublicEventBySlug(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await getPublishedEventBySlug(req.params.slug!);
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}
