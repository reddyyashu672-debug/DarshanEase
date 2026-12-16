const express = require('express');
const {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  checkRoleAccess,
} = require('../controllers/authController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
  registerValidator,
  loginValidator,
  updateProfileValidator,
  changePasswordValidator,
} = require('../middleware/validators/authValidator');

const router = express.Router();

// Public routes
router.post('/register', registerValidator, validateRequest, register);
router.post('/login', loginValidator, validateRequest, login);

// Protected authenticated user routes
router.get('/me', authenticate, getMe);
router.put('/me', authenticate, updateProfileValidator, validateRequest, updateMe);
router.put(
  '/change-password',
  authenticate,
  changePasswordValidator,
  validateRequest,
  changePassword
);

// Protected role-specific authorization endpoints
router.get(
  '/role-check/devotee',
  authenticate,
  authorizeRoles('devotee'),
  checkRoleAccess
);
router.get(
  '/role-check/organizer',
  authenticate,
  authorizeRoles('organizer'),
  checkRoleAccess
);
router.get(
  '/role-check/admin',
  authenticate,
  authorizeRoles('admin'),
  checkRoleAccess
);

module.exports = router;
