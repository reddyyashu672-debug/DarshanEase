const crypto = require('crypto');
const path = require('path');
const { UploadedMedia } = require('../models');
const { env } = require('../config/env');

const hasCloudinaryConfig = () =>
  Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret);

const sanitizeFilename = (originalName) => {
  const ext = path.extname(originalName || '').toLowerCase() || '.jpg';
  const base = path
    .basename(originalName || 'temple', ext)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `${base || 'temple'}-${Date.now()}${ext}`;
};

const resolveRequestBaseUrl = (req) => {
  if (env.publicBaseUrl) {
    return env.publicBaseUrl;
  }
  const forwardedProto = (req.get('x-forwarded-proto') || '').split(',')[0].trim();
  const protocol =
    forwardedProto || (env.nodeEnv === 'production' ? 'https' : req.protocol || 'http');
  const host = req.get('host');
  return host ? `${protocol}://${host}` : '';
};

const uploadToCloudinary = async (file) => {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'darshanease/temples';
  const signatureBase = `folder=${folder}&timestamp=${timestamp}${env.cloudinaryApiSecret}`;
  const signature = crypto.createHash('sha1').update(signatureBase).digest('hex');

  const form = new FormData();
  form.append('file', new Blob([file.buffer], { type: file.mimetype }), file.originalname);
  form.append('folder', folder);
  form.append('timestamp', String(timestamp));
  form.append('api_key', env.cloudinaryApiKey);
  form.append('signature', signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/image/upload`,
    {
      method: 'POST',
      body: form,
    }
  );

  const data = await response.json();
  if (!response.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || 'Cloud image upload failed');
  }

  return data.secure_url;
};

/**
 * Persists an uploaded image buffer either to Cloudinary (when configured)
 * or to MongoDB Atlas UploadedMedia so files survive Render restarts.
 */
const persistTempleImage = async (file, req) => {
  if (hasCloudinaryConfig()) {
    return uploadToCloudinary(file);
  }

  const safeName = sanitizeFilename(file.originalname);
  const media = await UploadedMedia.create({
    filename: safeName,
    mimeType: file.mimetype,
    size: file.size || file.buffer.length,
    data: file.buffer,
    uploadedBy: req.user?._id || null,
  });

  const baseUrl = resolveRequestBaseUrl(req);
  const relativePath = `/uploads/media/${media._id}/${encodeURIComponent(safeName)}`;
  return baseUrl ? `${baseUrl}${relativePath}` : relativePath;
};

module.exports = {
  persistTempleImage,
};
