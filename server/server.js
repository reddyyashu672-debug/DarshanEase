const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { env, validateEnv } = require('./config/env');
const connectDB = require('./config/db');
const apiRoutes = require('./routes');
const {
  notFoundHandler,
  errorHandler,
} = require('./middleware/errorMiddleware');

validateEnv();

const app = express();

app.disable('x-powered-by');

const normalizeOrigin = (origin) => origin.trim().replace(/\/+$/, '');

const allowedOrigins = env.clientUrl
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const vercelOriginPattern = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i;

const devLoopbackOrigins =
  env.nodeEnv !== 'production'
    ? ['http://localhost:5173', 'http://127.0.0.1:5173']
    : [];

// Core middleware
app.use(
  cors({
    origin: (origin, callback) => {
      const cleanOrigin = origin ? normalizeOrigin(origin) : '';
      if (
        !origin ||
        allowedOrigins.includes(cleanOrigin) ||
        devLoopbackOrigins.includes(cleanOrigin) ||
        vercelOriginPattern.test(cleanOrigin)
      ) {
        return callback(null, true);
      }
      const corsError = new Error('Origin not allowed by CORS');
      corsError.statusCode = 403;
      return callback(corsError);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 204,
  })
);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
}

// Serve uploaded temple images statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Mount MVC API routes
app.use('/api', apiRoutes);

// 404 & centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDB();
    app.listen(env.port, () => {
      const endpoint =
        env.nodeEnv === 'production' ? `port ${env.port}` : `http://localhost:${env.port}`;
      console.log(`DarshanEase server running in ${env.nodeEnv} mode on ${endpoint}`);
    });
  } catch (error) {
    console.error('Failed to start DarshanEase server:', error.message);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
