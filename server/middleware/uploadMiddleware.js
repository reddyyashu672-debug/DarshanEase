const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { env } = require('../config/env');

const TEMPLE_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'temples');
fs.mkdirSync(TEMPLE_UPLOAD_DIR, { recursive: true });

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, TEMPLE_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `temple-${safeSuffix}${ext}`);
  },
});

const imageFileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimeAllowed = ALLOWED_MIME_TYPES.has(file.mimetype);
  const extAllowed = ALLOWED_EXTENSIONS.has(ext);

  if (mimeAllowed && extAllowed) {
    return cb(null, true);
  }

  return cb(
    new ApiError(
      400,
      'Only JPG, JPEG, PNG, and WEBP temple images are allowed'
    ),
    false
  );
};

const uploadTempleImages = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: env.maxFileSizeMb * 1024 * 1024,
    files: 6,
  },
});

module.exports = {
  uploadTempleImages,
};
