import { Router } from 'express';
import { requireOrganizationAuth } from '../../middleware/auth';
import { handleGetDashboardOverview } from './dashboard.controller';

export function createDashboardRouter(): Router {
  const router = Router();
  router.get('/overview', requireOrganizationAuth, handleGetDashboardOverview);
  return router;
}
