import Joi from 'joi';

export const depositRequestSchema = {
  body: Joi.object({
    amount: Joi.number().integer().min(1000).required().messages({
      'number.min': 'Minimum deposit is 1,000',
      'number.max': 'Maximum deposit is 10,000,000',
    }),
    paymentMethod: Joi.string()
      .valid('bank_transfer', 'kbz_pay', 'wave_pay', 'cb_pay', 'aya_pay')
      .required(),
    bankDetails: Joi.object({
      bankName: Joi.string().max(100).optional(),
      accountNumber: Joi.string().max(50).optional(),
      accountName: Joi.string().max(100).optional(),
      transactionRef: Joi.string().max(100).optional(),
    }).required(),
    receiptUrl: Joi.string().uri().optional(),
    notes: Joi.string().max(500).optional(),
    telegramChatId: Joi.string().optional(),
  }),
};

export const withdrawalRequestSchema = {
  body: Joi.object({
    amount: Joi.number().integer().min(1000).required().messages({
      'number.min': 'Minimum withdrawal is 1,000',
      'number.max': 'Maximum withdrawal is 10,000,000',
    }),
    paymentMethod: Joi.string()
      .valid('bank_transfer', 'kbz_pay', 'wave_pay', 'cb_pay', 'aya_pay')
      .required(),
    bankDetails: Joi.object({
      bankName: Joi.string().max(100).required(),
      accountNumber: Joi.string().max(50).required(),
      accountName: Joi.string().max(100).required(),
    }).required(),
    notes: Joi.string().max(500).optional(),
    telegramChatId: Joi.string().optional(),
  }),
};

export const transactionListSchema = {
  query: Joi.object({
    cursor: Joi.string().optional(),
    limit: Joi.number().integer().min(1).max(100).default(20),
  }),
};

export const approveTransactionSchema = Joi.object({
  // No body needed, transaction ID in params
});

export const rejectTransactionSchema = {
  body: Joi.object({
    reason: Joi.string().min(3).max(500).required(),
  }),
};

export const adjustBalanceSchema = {
  body: Joi.object({
    userId: Joi.string().required(),
    amount: Joi.number().integer().min(0).required().messages({
      'number.base': 'Amount must be a number',
    }),
    reason: Joi.string().min(10).max(500).required(),
  }),
};

export const uploadReceiptSchema = Joi.object({
  // Validated by multer middleware
});
