import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

const candidateEnvPaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env'),
];

for (const envPath of candidateEnvPaths) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}

const optionalPostgresUrl = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine(
    (val) => val === '' || val.startsWith('postgres://') || val.startsWith('postgresql://'),
    { message: 'Must be a valid PostgreSQL connection string when provided' }
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default('http://localhost:3000'),
  API_BASE_URL: z.string().url().default('http://localhost:4000'),
  DATABASE_URL: optionalPostgresUrl,
  DIRECT_URL: optionalPostgresUrl,
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z
    .string()
    .trim()
    .regex(/^\d+[smhd]?$/, 'JWT_EXPIRES_IN must be a duration like 1h, 7d, or seconds')
    .default('7d'),
  COOKIE_NAME: z.string().trim().min(1).default('adon_session'),
  COOKIE_DOMAIN: z.string().trim().optional().default(''),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional().default(''),
  CLOUDINARY_API_KEY: z.string().trim().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().trim().optional().default(''),
  SMTP_HOST: z.string().trim().optional().default(''),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z
    .enum(['true', 'false', ''])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().trim().optional().default(''),
  SMTP_PASSWORD: z.string().optional().default(''),
  EMAIL_FROM: z.string().trim().optional().default('noreply@example.com'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const fieldIssues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid API environment configuration: ${fieldIssues.join('; ')}`);
}

export const env = parsed.data;
