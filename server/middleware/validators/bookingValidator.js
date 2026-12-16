const { body, param } = require('express-validator');
const { ALLOWED_PREFERRED_METHODS } = require('../../config/razorpay');

const createBookingValidator = [
  body('templeId')
    .notEmpty()
    .withMessage('Temple selection is required')
    .isMongoId()
    .withMessage('Invalid temple ID'),
  body('darshanServiceId')
    .notEmpty()
    .withMessage('Darshan service selection is required')
    .isMongoId()
    .withMessage('Invalid darshan service ID'),
  body('darshanDate')
    .notEmpty()
    .withMessage('Darshan date is required')
    .isISO8601()
    .withMessage('Please select a valid date'),
  body('timeSlot')
    .trim()
    .notEmpty()
    .withMessage('Darshan time slot is required'),
  body('ticketQuantity')
    .notEmpty()
    .withMessage('Ticket quantity is required')
    .isInt({ min: 1, max: 20 })
    .withMessage('Ticket quantity must be between 1 and 20'),
  body('preferredPaymentMethod')
    .optional({ values: 'falsy' })
    .trim()
    .isIn(ALLOWED_PREFERRED_METHODS)
    .withMessage('Unsupported preferred payment method selected'),
  body('devoteeDetails.fullName')
    .trim()
    .notEmpty()
    .withMessage('Devotee full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Devotee name must be between 2 and 100 characters'),
  body('devoteeDetails.email')
    .trim()
    .notEmpty()
    .withMessage('Devotee email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('devoteeDetails.phone')
    .trim()
    .notEmpty()
    .withMessage('Devotee phone number is required')
    .isLength({ min: 7, max: 20 })
    .withMessage('Please provide a valid phone number'),
  body('devoteeDetails.age')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 120 })
    .withMessage('Age must be between 1 and 120'),
  body('devoteeDetails.idProofType')
    .optional({ values: 'falsy' })
    .isIn(['Aadhaar', 'Passport', 'Voter ID', 'Driving License', 'PAN'])
    .withMessage('Invalid ID proof type'),
  body('devoteeDetails.idProofNumber')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 40 })
    .withMessage('ID proof number cannot exceed 40 characters'),
];

const verifyPaymentValidator = [
  param('id').isMongoId().withMessage('Invalid booking ID'),
  body('razorpay_order_id')
    .trim()
    .notEmpty()
    .withMessage('Razorpay order ID is required'),
  body('razorpay_payment_id')
    .trim()
    .notEmpty()
    .withMessage('Razorpay payment ID is required'),
  body('razorpay_signature')
    .trim()
    .notEmpty()
    .withMessage('Razorpay payment signature is required'),
];

const paymentFailureValidator = [
  param('id').isMongoId().withMessage('Invalid booking ID'),
  body('cancelled').optional().isBoolean().withMessage('Cancelled flag must be boolean'),
  body('code').optional({ values: 'falsy' }).trim().isLength({ max: 80 }),
  body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
];

const retryPaymentValidator = [
  param('id').isMongoId().withMessage('Invalid booking ID'),
  body('preferredPaymentMethod')
    .optional({ values: 'falsy' })
    .trim()
    .isIn(ALLOWED_PREFERRED_METHODS)
    .withMessage('Unsupported preferred payment method selected'),
];

module.exports = {
  createBookingValidator,
  verifyPaymentValidator,
  paymentFailureValidator,
  retryPaymentValidator,
};
