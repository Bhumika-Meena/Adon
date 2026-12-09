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
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const fieldIssues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid API environment configuration: ${fieldIssues.join('; ')}`);
}

export const env = parsed.data;
