import { Router } from 'express';
import { requireAdminAuth, requireOrganizationAuth } from '../../middleware/auth';
import { createAuthRateLimiter } from '../../middleware/rateLimit';
import { validateBody } from '../../middleware/validate';
import {
  handleAdminLogin,
  handleAdminLogout,
  handleAdminMe,
  handleOrganizationLogin,
  handleOrganizationLogout,
  handleOrganizationMe,
  handleOrganizationRegister,
} from './auth.controller';
import { loginSchema, organizationRegisterSchema } from './auth.schema';

export function createAuthRouter(): Router {
  const router = Router();
  const authRateLimiter = createAuthRateLimiter();

  router.post(
    '/organization/register',
    authRateLimiter,
    validateBody(organizationRegisterSchema),
    handleOrganizationRegister
  );
  router.post(
    '/organization/login',
    authRateLimiter,
    validateBody(loginSchema),
    handleOrganizationLogin
  );
  router.post('/organization/logout', handleOrganizationLogout);
  router.get('/organization/me', requireOrganizationAuth, handleOrganizationMe);

  // Admin has login/logout/me only — never expose public admin registration.
  router.post('/admin/login', authRateLimiter, validateBody(loginSchema), handleAdminLogin);
  router.post('/admin/logout', handleAdminLogout);
  router.get('/admin/me', requireAdminAuth, handleAdminMe);

  return router;
}
