import Joi from 'joi';

export const registerDeviceSchema = {
  body: Joi.object({
    platform: Joi.string().valid('ios', 'android', 'web').required(),
    pushToken: Joi.string().min(10).max(500).required(),
  }),
};
