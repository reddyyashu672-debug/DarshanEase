const express = require('express');
const { getAiStatus, chatWithAssistant } = require('../controllers/aiController');
const { optionalAuthenticate } = require('../middleware/authMiddleware');
const { aiChatLimiter } = require('../middleware/rateLimitMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { aiChatValidator } = require('../middleware/validators/aiValidator');

const router = express.Router();

router.get('/status', getAiStatus);
router.post(
  '/chat',
  optionalAuthenticate,
  aiChatLimiter,
  aiChatValidator,
  validateRequest,
  chatWithAssistant
);

module.exports = router;
