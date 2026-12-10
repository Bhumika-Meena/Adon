import { Router } from 'express';
import { requireAdminAuth } from '../../middleware/auth';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import {
  handleAdminOverview,
  handleGetAdminEventDetail,
  handleGetAdminOrganizationDetail,
  handleListAdminAuditLogs,
  handleListAdminEvents,
  handleListAdminOrganizations,
  handleTakedownAdminEvent,
  handleUpdateAdminOrganizationStatus,
} from './admin.controller';
import {
  adminEventIdParamSchema,
  adminOrganizationIdParamSchema,
  listAdminAuditLogsQuerySchema,
  listAdminEventsQuerySchema,
  listAdminOrganizationsQuerySchema,
  takedownEventSchema,
  updateOrganizationStatusSchema,
} from './admin.schema';

export function createAdminRouter(): Router {
  const router = Router();
  router.use(requireAdminAuth);

  router.get('/overview', handleAdminOverview);

  router.get(
    '/organizations',
    validateQuery(listAdminOrganizationsQuerySchema),
    handleListAdminOrganizations
  );
  router.get(
    '/organizations/:organizationId',
    validateParams(adminOrganizationIdParamSchema),
    handleGetAdminOrganizationDetail
  );
  router.patch(
    '/organizations/:organizationId/status',
    validateParams(adminOrganizationIdParamSchema),
    validateBody(updateOrganizationStatusSchema),
    handleUpdateAdminOrganizationStatus
  );

  router.get('/events', validateQuery(listAdminEventsQuerySchema), handleListAdminEvents);
  router.get(
    '/events/:eventId',
    validateParams(adminEventIdParamSchema),
    handleGetAdminEventDetail
  );
  router.post(
    '/events/:eventId/takedown',
    validateParams(adminEventIdParamSchema),
    validateBody(takedownEventSchema),
    handleTakedownAdminEvent
  );

  router.get('/audit-logs', validateQuery(listAdminAuditLogsQuerySchema), handleListAdminAuditLogs);

  return router;
}
