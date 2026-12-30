import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { sendError } from '../utils/apiResponse';

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
};

export const errorHandler = (
  err: unknown,
  req: Request & { requestId?: string },
  res: Response,
  _next: NextFunction
): Response => {
  if (err instanceof AppError) {
    return sendError(res, err.message, err.statusCode, err.code, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(
      res,
      'Validation failed',
      400,
      'VALIDATION_ERROR',
      err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      }))
    );
  }

  const mongooseErr = err as {
    name?: string;
    code?: number;
    keyValue?: Record<string, unknown>;
    errors?: Record<string, { message: string }>;
    message?: string;
    stack?: string;
  };

  if (mongooseErr?.code === 11000) {
    const fields = Object.keys(mongooseErr.keyValue || {}).join(', ');
    return sendError(
      res,
      `Duplicate value for field(s): ${fields || 'unique constraint'}`,
      409,
      'DUPLICATE_KEY'
    );
  }

  if (mongooseErr?.name === 'ValidationError' && mongooseErr.errors) {
    return sendError(
      res,
      'Database validation failed',
      400,
      'DB_VALIDATION_ERROR',
      Object.values(mongooseErr.errors).map((e) => e.message)
    );
  }

  if (mongooseErr?.name === 'CastError') {
    return sendError(res, 'Invalid resource identifier', 400, 'INVALID_ID');
  }

  if (!env.isTest) {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        event: 'unhandled_api_error',
        requestId: req.requestId || null,
        method: req.method,
        path: req.originalUrl,
        message: mongooseErr?.message || String(err),
        stack: mongooseErr?.stack?.split('\n').slice(0, 6).join(' | '),
      })
    );
  }

  return sendError(
    res,
    env.isProd ? 'An unexpected error occurred' : mongooseErr?.message || 'Internal server error',
    500,
    'INTERNAL_ERROR',
    req.requestId ? { requestId: req.requestId } : undefined
  );
};
