import type { Request, Response, NextFunction } from 'express';
import ApiError from './ApiError';

// returns a new object containing only the listed keys from obj
// Example
// pick({ a:1, b:2, c:3 }, ['a','c'])
// => { a:1, c:3 }
const pick = (obj: any, keys: string[]) =>
  keys.reduce((acc: any, key: string) => {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key)) acc[key] = obj[key];
    return acc;
  }, {} as any);

export const validate =
  (schema: any) => (req: Request, _res: Response, next: NextFunction) => {
    const validSchema: any = pick(schema, ['params', 'query', 'body', 'headers']);
    const object: any = pick(req as any, Object.keys(validSchema));
    const { value, error } = validSchema.body
      ? validSchema.body.validate(object.body, {
          abortEarly: false,
          stripUnknown: true,
        })
      : { value: object, error: null };

    if (error) {
      const msg = (error.details as any[])
        .map((d: any) => d.message.replace(/"/g, ''))
        .join(', ');
      return next(ApiError.badRequest(msg));
    }
    if (validSchema.body) (req as any).body = value;
    return next();
  };

export const is2DNumber = (str: string): boolean => {
  return /^[0-9]{2}$/.test(str);
};

export const is3DNumber = (str: string): boolean => {
  return /^[0-9]{3}$/.test(str);
};

export const normalize2D = (num: string | number): string => {
  return String(num).padStart(2, '0');
};

export const normalize3D = (num: string | number): string => {
  return String(num).padStart(3, '0');
};
