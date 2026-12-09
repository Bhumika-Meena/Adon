import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const PLACEHOLDER_PG_URL = 'postgresql://placeholder:placeholder@localhost:5432/placeholder';

function readEnvValueFromRoot(key) {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) {
    return '';
  }
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }
    const name = line.slice(0, eqIndex).trim();
    if (name === key) {
      return line
        .slice(eqIndex + 1)
        .trim()
        .replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return '';
}

const childEnv = { ...process.env };
let usedPlaceholder = false;

for (const key of ['DATABASE_URL', 'DIRECT_URL']) {
  const current = (childEnv[key] || readEnvValueFromRoot(key)).trim();
  if (!current) {
    childEnv[key] = PLACEHOLDER_PG_URL;
    usedPlaceholder = true;
  }
}

if (usedPlaceholder) {
  console.log(
    'Note: Using syntactically valid placeholder DATABASE_URL/DIRECT_URL for local Prisma schema validation (no live database connection).'
  );
}

const prismaPkgDir = path.dirname(require.resolve('prisma/package.json'));
const prismaCliPath = path.join(prismaPkgDir, 'build', 'index.js');

execFileSync(process.execPath, [prismaCliPath, 'validate', '--schema=prisma/schema.prisma'], {
  stdio: 'inherit',
  env: childEnv,
});
