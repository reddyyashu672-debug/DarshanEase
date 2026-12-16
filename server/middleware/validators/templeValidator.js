const { body } = require('express-validator');

const darshanServiceValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Darshan service name is required')
    .isLength({ max: 120 })
    .withMessage('Service name cannot exceed 120 characters'),
  body('type')
    .trim()
    .notEmpty()
    .withMessage('Darshan category is required')
    .isIn(['Normal', 'VIP', 'Special', 'Aarti'])
    .withMessage('Type must be Normal, VIP, Special, or Aarti'),
  body('price')
    .notEmpty()
    .withMessage('Ticket price is required')
    .isFloat({ min: 0 })
    .withMessage('Ticket price cannot be negative'),
  body('convenienceFeePercent')
    .optional()
    .isFloat({ min: 0, max: 50 })
    .withMessage('Convenience fee must be between 0% and 50%'),
  body('availableSlots')
    .notEmpty()
    .withMessage('Available slot capacity is required')
    .isInt({ min: 0 })
    .withMessage('Available slots must be a non-negative integer'),
  body('durationMinutes')
    .optional()
    .isInt({ min: 15 })
    .withMessage('Duration must be at least 15 minutes'),
];

const verifyTempleValidator = [
  body('status')
    .trim()
    .notEmpty()
    .withMessage('Verification status is required')
    .isIn(['verified', 'rejected', 'pending'])
    .withMessage('Status must be verified, rejected, or pending'),
  body('rejectionReason')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Rejection reason cannot exceed 500 characters'),
];

const osmImportValidator = [
  body('country')
    .trim()
    .notEmpty()
    .withMessage('Country is required for OpenStreetMap discovery'),
  body('city').optional({ values: 'falsy' }).trim(),
  body('religion')
    .optional({ values: 'falsy' })
    .trim()
    .isIn([
      'hindu',
      'christian',
      'muslim',
      'buddhist',
      'jain',
      'sikh',
      'jewish',
      'shinto',
      'taoist',
      'indigenous',
      'all',
    ])
    .withMessage('Invalid religion filter for OpenStreetMap discovery'),
  body('limit')
    .optional()
    .isInt({ min: 1, max: 30 })
    .withMessage('Limit must be between 1 and 30'),
];

const taxonomyValidator = [
  body('kind')
    .trim()
    .notEmpty()
    .withMessage('Kind is required')
    .isIn(['religion', 'category'])
    .withMessage('Kind must be either religion or category'),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters'),
  body('description')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
];

module.exports = {
  darshanServiceValidator,
  verifyTempleValidator,
  osmImportValidator,
  taxonomyValidator,
};
