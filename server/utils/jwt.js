const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

/**
 * Generates a signed JWT access token for an authenticated user.
 */
const generateToken = (user) => {
  const payload = {
    sub: user._id.toString(),
    role: user.role,
  };

  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

/**
 * Verifies a JWT access token and returns its decoded payload.
 */
const verifyToken = (token) => {
  return jwt.verify(token, env.jwtSecret);
};

module.exports = {
  generateToken,
  verifyToken,
};
