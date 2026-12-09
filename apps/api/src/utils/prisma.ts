import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';

let prismaInstance: PrismaClient | null = null;

export function getPrismaClient(): PrismaClient | null {
  if (!env.DATABASE_URL) {
    return null;
  }

  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }

  return prismaInstance;
}

export function requirePrismaClient(): PrismaClient {
  const client = getPrismaClient();
  if (!client) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured.');
  }
  return client;
}

export type DatabaseHealthStatus =
  | { status: 'unconfigured'; connected: false; message: string }
  | { status: 'connected'; connected: true }
  | { status: 'error'; connected: false; message: string };

export async function checkDatabaseHealth(): Promise<DatabaseHealthStatus> {
  const client = getPrismaClient();
  if (!client) {
    return {
      status: 'unconfigured',
      connected: false,
      message: 'DATABASE_URL is not configured yet.',
    };
  }

  try {
    await client.$queryRaw`SELECT 1`;
    return { status: 'connected', connected: true };
  } catch {
    return {
      status: 'error',
      connected: false,
      message: 'Unable to reach PostgreSQL database.',
    };
  }
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}
