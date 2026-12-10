import type { NextFunction, Request, Response } from 'express';
import type { SaveRegistrationFormInput } from './registrationForms.schema';
import {
  getEventRegistrationForm,
  saveEventRegistrationForm,
} from './registrationForms.service';

export async function handleGetRegistrationForm(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const fields = await getEventRegistrationForm(
      req.organization!.organizationId,
      req.params.eventId!
    );
    res.status(200).json({ success: true, data: { fields } });
  } catch (error) {
    next(error);
  }
}

export async function handleSaveRegistrationForm(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const fields = await saveEventRegistrationForm(
      req.organization!.organizationId,
      req.params.eventId!,
      req.body as SaveRegistrationFormInput
    );
    res.status(200).json({ success: true, data: { fields } });
  } catch (error) {
    next(error);
  }
}
