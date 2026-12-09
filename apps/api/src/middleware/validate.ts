import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { AppError } from './errorHandler';

function formatZodError(error: { issues: Array<{ path: (string | number)[]; message: string }> }, fallback: string) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || fallback,
    message: issue.message,
  }));
}

export function validateBody<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Please correct the submitted fields.',
          formatZodError(result.error, 'body')
        )
      );
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateParams<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid route parameters.',
          formatZodError(result.error, 'params')
        )
      );
      return;
    }
    req.params = result.data as Record<string, string>;
    next();
  };
}

export function validateQuery<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid query parameters.',
          formatZodError(result.error, 'query')
        )
      );
      return;
    }
    req.validatedQuery = result.data;
    next();
  };
}

declare global {
  namespace Express {
    interface Request {
      validatedQuery?: unknown;
    }
  }
}
