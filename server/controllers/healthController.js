const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const healthService = require('../services/healthService');

/**
 * @desc    Check API server and MongoDB database health
 * @route   GET /api/health
 * @access  Public
 */
const getHealth = asyncHandler(async (_req, res) => {
  const health = await healthService.getHealthStatus();
  const statusCode = health.database.ping ? 200 : 503;

  return sendSuccess(
    res,
    statusCode,
    'DarshanEase API and MongoDB health check',
    health
  );
});

module.exports = {
  getHealth,
};
