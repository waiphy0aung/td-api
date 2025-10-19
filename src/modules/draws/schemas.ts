import Joi from 'joi';

export const historyQuerySchema = {
  query: Joi.object({
    before: Joi.string().isoDate().optional(),
    limit: Joi.number().integer().min(1).max(100).default(60),
  }),
};

export const correctDrawSchema = {
  body: Joi.object({
    date: Joi.string().isoDate().required(),
    session: Joi.string().valid('MORNING', 'AFTERNOON').required(),
    twoD: Joi.string()
      .pattern(/^[0-9]{2}$/)
      .optional(),
    threeD: Joi.string()
      .pattern(/^[0-9]{3}$/)
      .optional(),
    note: Joi.string().max(500).optional(),
  }),
};
