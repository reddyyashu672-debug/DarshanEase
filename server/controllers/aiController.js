const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const aiService = require('../services/aiService');

/**
 * @desc    Return safe AI Assistant configuration status without exposing secrets
 * @route   GET /api/ai/status
 * @access  Public
 */
const getAiStatus = asyncHandler(async (_req, res) => {
  const status = aiService.getAiStatus();
  return sendSuccess(res, 200, 'AI Assistant status fetched successfully', status);
});

/**
 * @desc    Send a grounded multilingual chat request to OpenRouter free AI model
 * @route   POST /api/ai/chat
 * @access  Public (Optional JWT for user booking assistance)
 */
const chatWithAssistant = asyncHandler(async (req, res) => {
  const result = await aiService.generateAssistantReply({
    message: req.body?.message,
    messages: req.body?.messages,
    user: req.user || null,
  });

  return sendSuccess(res, 200, 'AI Assistant response generated successfully', result);
});

module.exports = {
  getAiStatus,
  chatWithAssistant,
};
