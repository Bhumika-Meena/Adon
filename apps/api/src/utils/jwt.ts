import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';

export type TokenPurpose = 'organization' | 'platform-admin';

const TOKEN_ISSUER = 'event-platform-api';

const tokenPayloadSchema = z.object({
  sub: z.string().uuid(),
  purpose: z.enum(['organization', 'platform-admin']),
  aud: z.enum(['organization', 'platform-admin']),
  email: z.string().email(),
  exp: z.number().int().positive(),
});

export type AuthTokenPayload = {
  sub: string;
  purpose: TokenPurpose;
  email: string;
};

export type VerifiedAuthToken = AuthTokenPayload & {
  aud: TokenPurpose;
  exp: number;
};

export function signAuthToken(payload: AuthTokenPayload): string {
  const expiresIn = env.JWT_EXPIRES_IN as SignOptions['expiresIn'];
  return jwt.sign(
    {
      purpose: payload.purpose,
      email: payload.email,
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      subject: payload.sub,
      audience: payload.purpose,
      issuer: TOKEN_ISSUER,
      expiresIn,
    }
  );
}

export function verifyAuthToken(token: string): VerifiedAuthToken | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: TOKEN_ISSUER,
      ignoreExpiration: false,
    });
    const parsed = tokenPayloadSchema.safeParse(decoded);
    if (!parsed.success) {
      return null;
    }
    if (parsed.data.aud !== parsed.data.purpose) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}
