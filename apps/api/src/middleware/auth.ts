import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { verifyAuthToken, type TokenPurpose } from '../utils/jwt';
import { requirePrismaClient } from '../utils/prisma';
import { AppError } from './errorHandler';

export interface OrganizationPrincipal {
  type: 'organization';
  organizationId: string;
  name: string;
  email: string;
  phone: string;
  description: string | null;
  logoUrl: string | null;
  status: 'ACTIVE';
  createdAt: Date;
}

export interface AdminPrincipal {
  type: 'platform-admin';
  adminId: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      organization?: OrganizationPrincipal;
      admin?: AdminPrincipal;
    }
  }
}

function extractVerifiedToken(req: Request, expectedPurpose: TokenPurpose) {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const rawToken = cookies?.[env.COOKIE_NAME];

  if (typeof rawToken !== 'string' || !rawToken.trim()) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.');
  }

  const payload = verifyAuthToken(rawToken);
  if (!payload) {
    throw new AppError(401, 'INVALID_TOKEN', 'Session is invalid or expired.');
  }

  if (payload.purpose !== expectedPurpose || payload.aud !== expectedPurpose) {
    throw new AppError(
      403,
      'FORBIDDEN_PRINCIPAL',
      'Your account type is not permitted to access this resource.'
    );
  }

  return payload;
}

export async function requireOrganizationAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payload = extractVerifiedToken(req, 'organization');
    const prisma = requirePrismaClient();

    const org = await prisma.organization.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        description: true,
        logoUrl: true,
        status: true,
        createdAt: true,
      },
    });

    if (!org) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Organization session is no longer valid.');
    }

    if (org.status !== 'ACTIVE') {
      throw new AppError(
        403,
        'ORGANIZATION_INACTIVE',
        'This organization account has been deactivated.'
      );
    }

    req.organization = {
      type: 'organization',
      organizationId: org.id,
      name: org.name,
      email: org.email,
      phone: org.phone,
      description: org.description,
      logoUrl: org.logoUrl,
      status: 'ACTIVE',
      createdAt: org.createdAt,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export async function requireAdminAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payload = extractVerifiedToken(req, 'platform-admin');
    const prisma = requirePrismaClient();

    const admin = await prisma.platformAdmin.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        createdAt: true,
      },
    });

    if (!admin) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Administrator session is no longer valid.');
    }

    if (!admin.isActive) {
      throw new AppError(403, 'ADMIN_INACTIVE', 'Administrator account is inactive.');
    }

    req.admin = {
      type: 'platform-admin',
      adminId: admin.id,
      name: admin.name,
      email: admin.email,
      isActive: admin.isActive,
      createdAt: admin.createdAt,
    };
    next();
  } catch (error) {
    next(error);
  }
}
