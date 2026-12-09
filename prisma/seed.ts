import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { z } from 'zod';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

const seedEnvSchema = z.object({
  ADMIN_EMAIL: z.string().trim().email('ADMIN_EMAIL must be a valid email'),
  ADMIN_PASSWORD: z.string().min(8, 'ADMIN_PASSWORD must be at least 8 characters'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
});

export async function seedPlatformAdmin(prisma: PrismaClient): Promise<{
  id: string;
  email: string;
}> {
  const parsed = seedEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid seed environment configuration: ${issues.join('; ')}`);
  }

  const normalizedEmail = parsed.data.ADMIN_EMAIL.toLowerCase();
  const passwordHash = await bcrypt.hash(parsed.data.ADMIN_PASSWORD, parsed.data.BCRYPT_ROUNDS);

  const admin = await prisma.platformAdmin.upsert({
    where: { email: normalizedEmail },
    update: {
      passwordHash,
      isActive: true,
    },
    create: {
      email: normalizedEmail,
      name: 'Platform Administrator',
      passwordHash,
      isActive: true,
    },
    select: {
      id: true,
      email: true,
    },
  });

  return admin;
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase();

if (isDirectExecution) {
  const prisma = new PrismaClient();
  seedPlatformAdmin(prisma)
    .then((admin) => {
      console.log(`Seeded PlatformAdmin (${admin.email}) id=${admin.id}`);
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : 'Seed failed');
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
