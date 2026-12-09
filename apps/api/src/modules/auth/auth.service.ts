import { Prisma } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler';
import { signAuthToken } from '../../utils/jwt';
import { hashPassword, verifyPassword } from '../../utils/password';
import { requirePrismaClient } from '../../utils/prisma';
import type { LoginInput, OrganizationRegisterInput } from './auth.schema';

const safeOrganizationSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  description: true,
  logoUrl: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

const safeAdminSelect = {
  id: true,
  name: true,
  email: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function registerOrganization(input: OrganizationRegisterInput) {
  const prisma = requirePrismaClient();

  const existing = await prisma.organization.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An organization with this email already exists.');
  }

  const passwordHash = await hashPassword(input.password);

  try {
    const organization = await prisma.organization.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash,
        description: input.description ?? null,
        logoUrl: input.logoUrl ?? null,
        status: 'ACTIVE',
      },
      select: safeOrganizationSelect,
    });

    const token = signAuthToken({
      sub: organization.id,
      purpose: 'organization',
      email: organization.email,
    });

    return { organization, token };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(
        409,
        'EMAIL_ALREADY_EXISTS',
        'An organization with this email already exists.'
      );
    }
    throw error;
  }
}

export async function loginOrganization(input: LoginInput) {
  const prisma = requirePrismaClient();

  const organizationRecord = await prisma.organization.findUnique({
    where: { email: input.email },
    select: {
      ...safeOrganizationSelect,
      passwordHash: true,
    },
  });

  if (!organizationRecord) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const passwordMatches = await verifyPassword(input.password, organizationRecord.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (organizationRecord.status !== 'ACTIVE') {
    throw new AppError(
      403,
      'ORGANIZATION_INACTIVE',
      'This organization account has been deactivated.'
    );
  }

  const { passwordHash: _omitted, ...organization } = organizationRecord;

  const token = signAuthToken({
    sub: organization.id,
    purpose: 'organization',
    email: organization.email,
  });

  return { organization, token };
}

export async function loginAdmin(input: LoginInput) {
  const prisma = requirePrismaClient();

  const adminRecord = await prisma.platformAdmin.findUnique({
    where: { email: input.email },
    select: {
      ...safeAdminSelect,
      passwordHash: true,
    },
  });

  if (!adminRecord) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const passwordMatches = await verifyPassword(input.password, adminRecord.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (!adminRecord.isActive) {
    throw new AppError(403, 'ADMIN_INACTIVE', 'Administrator account is inactive.');
  }

  const { passwordHash: _omitted, ...admin } = adminRecord;

  const token = signAuthToken({
    sub: admin.id,
    purpose: 'platform-admin',
    email: admin.email,
  });

  return { admin, token };
}
