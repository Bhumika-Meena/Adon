import { Router } from 'express';
import { validateBody, validateParams } from '../../middleware/validate';
import { eventIdParamSchema } from '../events/events.schema';
import {
  handleGetRegistrationForm,
  handleSaveRegistrationForm,
} from './registrationForms.controller';
import { saveRegistrationFormSchema } from './registrationForms.schema';

export function createEventRegistrationFormRouter(): Router {
  const router = Router({ mergeParams: true });

  router.get('/', validateParams(eventIdParamSchema), handleGetRegistrationForm);
  router.put(
    '/',
    validateParams(eventIdParamSchema),
    validateBody(saveRegistrationFormSchema),
    handleSaveRegistrationForm
  );

  return router;
}
