import type { NextFunction, Request, Response } from 'express';
import { getOrganizationDashboardOverview } from './dashboard.service';

export async function handleGetDashboardOverview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const overview = await getOrganizationDashboardOverview(req.organization!.organizationId);
    res.status(200).json({
      success: true,
      data: overview,
    });
  } catch (error) {
    next(error);
  }
}
