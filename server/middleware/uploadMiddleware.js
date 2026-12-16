const path = require('path');
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { env } = require('../config/env');
const { persistTempleImage } = require('../utils/mediaStorage');

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const storage = multer.memoryStorage();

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

const persistUploadedTempleImages = async (req, _res, next) => {
  try {
    if (!Array.isArray(req.files) || req.files.length === 0) {
      return next();
    }

    await Promise.all(
      req.files.map(async (file) => {
        file.cloudUrl = await persistTempleImage(file, req);
      })
    );

    return next();
  } catch (error) {
    return next(error);
  }
};

const uploadAndPersistTempleImages = (fieldName = 'images', maxCount = 6) => [
  uploadTempleImages.array(fieldName, maxCount),
  persistUploadedTempleImages,
];

module.exports = {
  uploadTempleImages,
  uploadAndPersistTempleImages,
};
