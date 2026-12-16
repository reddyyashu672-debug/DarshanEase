const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const ApiError = require('../utils/ApiError');

/**
 * Protects DarshanEase AI Assistant endpoint against abuse and preserves OpenRouter free quota.
 */
const aiChatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => {
    if (req.user?._id) {
      return `ai-user:${req.user._id.toString()}`;
    }
    return `ai-ip:${ipKeyGenerator(req.ip || '127.0.0.1')}`;
  },
  handler: (_req, _res, next) => {
    next(
      new ApiError(
        429,
        'Too many AI chat requests in a short time. Please wait a minute before sending another message.'
      )
    );
  },
});

module.exports = { aiChatLimiter };
