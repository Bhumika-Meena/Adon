import type { NextFunction, Request, Response } from 'express';
import type { SubmitPublicRegistrationInput } from './publicRegistrations.schema';
import {
  createPublicRegistration,
  getPublicRegistrationConfirmation,
} from './publicRegistrations.service';

export async function handleSubmitPublicRegistration(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const confirmation = await createPublicRegistration(
      req.params.slug!,
      req.body as SubmitPublicRegistrationInput
    );
    res.status(201).json({
      success: true,
      data: { confirmation },
    });
  } catch (error) {
    next(error);
  }
}

export async function handleGetPublicRegistrationConfirmation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const confirmation = await getPublicRegistrationConfirmation(
      req.params.slug!,
      req.params.registrationCode!
    );
    res.status(200).json({
      success: true,
      data: { confirmation },
    });
  } catch (error) {
    next(error);
  }
}
