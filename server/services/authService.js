const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const { generateToken } = require('../utils/jwt');

const ALLOWED_PUBLIC_ROLES = new Set(['devotee', 'organizer']);

/**
 * Registers a new Devotee or Temple Organizer in MongoDB and returns a JWT.
 */
const registerUser = async ({
  name,
  email,
  password,
  phone,
  role = 'devotee',
  organizationName,
}) => {
  const normalizedRole = typeof role === 'string' ? role.trim().toLowerCase() : 'devotee';

  if (normalizedRole === 'admin') {
    throw new ApiError(403, 'Public admin registration is not allowed.');
  }

  if (!ALLOWED_PUBLIC_ROLES.has(normalizedRole)) {
    throw new ApiError(400, 'Role must be either devotee or organizer.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    phone: phone?.trim() || undefined,
    role: normalizedRole,
    organizationName:
      normalizedRole === 'organizer' ? organizationName?.trim() || undefined : undefined,
  });

  const token = generateToken(user);

  return {
    user: user.toJSON(),
    token,
  };
};

/**
 * Authenticates a Devotee, Organizer, or Admin by email and password.
 */
const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact an administrator.');
  }

  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = generateToken(user);

  return {
    user: user.toJSON(),
    token,
  };
};

/**
 * Fetches the authenticated user's profile from MongoDB.
 */
const getProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User account not found.');
  }
  return user.toJSON();
};

/**
 * Updates safe profile fields for the currently authenticated user.
 */
const updateProfile = async (userId, { name, phone, organizationName }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User account not found.');
  }

  if (name !== undefined) user.name = name.trim();
  if (phone !== undefined) user.phone = phone.trim();
  if (organizationName !== undefined && user.role === 'organizer') {
    user.organizationName = organizationName.trim();
  }

  await user.save();
  return user.toJSON();
};

/**
 * Changes the password for the authenticated user after verifying current password.
 */
const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new ApiError(404, 'User account not found.');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(401, 'Current password is incorrect.');
  }

  user.password = newPassword;
  await user.save();
};

module.exports = {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  changePassword,
};
