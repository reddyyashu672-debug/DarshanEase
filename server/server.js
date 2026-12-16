const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const mongoose = require('mongoose');
const { env, validateEnv } = require('./config/env');
const connectDB = require('./config/db');
const { UploadedMedia } = require('./models');
const apiRoutes = require('./routes');
const {
  notFoundHandler,
  errorHandler,
} = require('./middleware/errorMiddleware');

validateEnv();

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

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

// Serve uploaded temple images stored persistently in MongoDB Atlas
const servePersistedMedia = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Media not found' });
    }
    const media = await UploadedMedia.findById(id).lean();
    if (!media || !media.data) {
      return res.status(404).json({ success: false, message: 'Media not found' });
    }
    const buffer = Buffer.isBuffer(media.data)
      ? media.data
      : Buffer.from(media.data.buffer || media.data);
    res.setHeader('Content-Type', media.mimeType || 'image/jpeg');
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.status(200).send(buffer);
  } catch (error) {
    return next(error);
  }
};

app.get('/uploads/media/:id/:filename', servePersistedMedia);
app.get('/uploads/media/:id', servePersistedMedia);

// Serve uploaded temple images statically (existing curated assets & local disk fallback)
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
