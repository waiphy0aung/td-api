import Joi from 'joi';
import { BET_LIMITS } from '../../config';

const amountSchema = Joi.number()
  .integer()
  .min(BET_LIMITS.MIN_AMOUNT)
  .max(BET_LIMITS.MAX_AMOUNT)
  .required();

const legacyItem = Joi.object({
  number: Joi.string()
    .pattern(/^[0-9]{2}$/)
    .required(),
  amount: amountSchema,
});

const twoDigitWithType = Joi.object({
  type: Joi.string().valid('SINGLE', 'BOX').required(),
  value: Joi.string()
    .pattern(/^[0-9]{2}$/)
    .required(),
  amount: amountSchema,
});

const digitGroup = Joi.object({
  type: Joi.string().valid('HEAD', 'TAIL').required(),
  value: Joi.alternatives()
    .try(Joi.string().pattern(/^[0-9]$/), Joi.number().integer().min(0).max(9))
    .required(),
  amount: amountSchema,
});

const noValueTypes = Joi.object({
  type: Joi.string().valid('EVEN', 'ODD', 'UP', 'DOWN', 'DOUBLE').required(),
  amount: amountSchema,
});

export const createBetSchema = {
  body: Joi.object({
    bets: Joi.array()
      .items(
        Joi.alternatives().try(legacyItem, twoDigitWithType, digitGroup, noValueTypes)
      )
      .min(1)
      .max(BET_LIMITS.MAX_ITEMS_PER_BATCH)
      .required(),
    session: Joi.string().valid('MORNING', 'AFTERNOON').required(),
  }),
};

export const listBetsQuerySchema = {
  query: Joi.object({
    cursor: Joi.string().optional(),
    limit: Joi.number().integer().min(1).max(50).default(20),
  }),
};
