const dotenv = require('dotenv');

dotenv.config();

const requiredVars = ['MONGO_URI', 'JWT_SECRET'];

const validateEnv = () => {
  const missing = requiredVars.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Please check your server/.env file.`
    );
  }
};

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB) || 5,
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  razorpayMode: (process.env.RAZORPAY_MODE || 'test').trim().toLowerCase(),
  openrouterApiKey: (process.env.OPENROUTER_API_KEY || '').trim(),
  openrouterModel: (process.env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free').trim(),
  openrouterFallbackModel: (
    process.env.OPENROUTER_FALLBACK_MODEL || 'google/gemma-4-26b-a4b-it:free'
  ).trim(),
  openrouterMaxTokens: Math.min(Number(process.env.OPENROUTER_MAX_TOKENS) || 900, 1500),
  publicBaseUrl: (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_API_URL || '')
    .trim()
    .replace(/\/+$/, ''),
  cloudinaryCloudName: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
  cloudinaryApiKey: (process.env.CLOUDINARY_API_KEY || '').trim(),
  cloudinaryApiSecret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
};

module.exports = { env, validateEnv };
