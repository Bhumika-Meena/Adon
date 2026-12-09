import type { NextFunction, Request, Response } from 'express';
import type { SaveLandingPageInput } from './landingPages.schema';
import { getEventLandingPage, saveEventLandingPage } from './landingPages.service';

export async function handleGetLandingPage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const landingPage = await getEventLandingPage(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: { landingPage } });
  } catch (error) {
    next(error);
  }
}

export async function handleSaveLandingPage(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const landingPage = await saveEventLandingPage(
      req.organization!.organizationId,
      req.params.eventId!,
      req.body as SaveLandingPageInput
    );
    res.status(200).json({ success: true, data: { landingPage } });
  } catch (error) {
    next(error);
  }
}
