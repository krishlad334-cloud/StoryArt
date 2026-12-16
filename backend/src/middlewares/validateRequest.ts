import { NextFunction, Request, Response } from 'express';
import { AnyZodObject, ZodEffects } from 'zod';
import { AppError } from '../utils/AppError';

type SchemaType = AnyZodObject | ZodEffects<AnyZodObject>;

export const validateRequest =
  (schemas: { body?: SchemaType; query?: SchemaType; params?: SchemaType }) =>
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (schemas.body) {
        req.body = await schemas.body.parseAsync(req.body);
      }
      if (schemas.query) {
        req.query = (await schemas.query.parseAsync(req.query)) as Request['query'];
      }
      if (schemas.params) {
        req.params = (await schemas.params.parseAsync(req.params)) as Request['params'];
      }
      next();
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
        return;
      }
      next(error);
    }
  };
