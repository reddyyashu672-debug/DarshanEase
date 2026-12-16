const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const authService = require('../services/authService');

/**
 * @desc    Register a new Devotee or Temple Organizer
 * @route   POST /api/auth/register
 * @access  Public (Admin role forbidden)
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role, organizationName } = req.body;
  const result = await authService.registerUser({
    name,
    email,
    password,
    phone,
    role,
    organizationName,
  });

  return sendSuccess(res, 201, 'User registered successfully', result);
});

/**
 * @desc    Login with email and password
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.loginUser({ email, password });

  return sendSuccess(res, 200, 'Login successful', result);
});

/**
 * @desc    Get current authenticated user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getProfile(req.user._id);
  return sendSuccess(res, 200, 'Authenticated profile fetched', { user });
});

/**
 * @desc    Update current authenticated user profile
 * @route   PUT /api/auth/me
 * @access  Private
 */
const updateMe = asyncHandler(async (req, res) => {
  const { name, phone, organizationName } = req.body;
  const user = await authService.updateProfile(req.user._id, {
    name,
    phone,
    organizationName,
  });

  return sendSuccess(res, 200, 'Profile updated successfully', { user });
});

/**
 * @desc    Change password for authenticated user
 * @route   PUT /api/auth/change-password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await authService.changePassword(req.user._id, {
    currentPassword,
    newPassword,
  });

  return sendSuccess(res, 200, 'Password updated successfully');
});

/**
 * @desc    Verify role-based access for protected role routes
 * @route   GET /api/auth/role-check/:role
 * @access  Private (role-restricted)
 */
const checkRoleAccess = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, `Authorized access granted for ${req.user.role}`, {
    userId: req.user._id,
    role: req.user.role,
    email: req.user.email,
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  checkRoleAccess,
};
