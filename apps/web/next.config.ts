import fs from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

function resolveRootPublicApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL;
  }

  const rootEnvPath = path.resolve(process.cwd(), '../../.env');
  if (fs.existsSync(rootEnvPath)) {
    const lines = fs.readFileSync(rootEnvPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (line.startsWith('NEXT_PUBLIC_API_BASE_URL=')) {
        const value = line
          .slice('NEXT_PUBLIC_API_BASE_URL='.length)
          .trim()
          .replace(/^(['"])(.*)\1$/, '$2');
        if (value) {
          return value;
        }
      }
    }
  }

  return 'http://localhost:4000';
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_BASE_URL: resolveRootPublicApiBaseUrl(),
  },
};

export default nextConfig;
