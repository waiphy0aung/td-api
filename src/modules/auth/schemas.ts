import Joi from 'joi';
import { PASSWORD_POLICY } from '../../config';

export const registerSchema = {
  body: Joi.object({
    email: Joi.string().email().allow(null),
    phone: Joi.string()
      .pattern(/^[0-9]{10,15}$/)
      .allow(null),
    name: Joi.string().min(2).max(100).required(),
    password: Joi.string()
      .min(PASSWORD_POLICY.MIN_LENGTH)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      .required()
      .messages({
        'string.pattern.base': 'Password must contain uppercase, lowercase, and number',
      }),
  }).xor('email', 'phone'),
};

export const loginSchema = {
  body: Joi.object({
    email: Joi.string().email().allow(null),
    phone: Joi.string()
      .pattern(/^[0-9]{10,15}$/)
      .allow(null),
    password: Joi.string().required(),
  }).xor('email', 'phone'),
};
