const express = require('express');
const {
  getPaymentMethods,
  createBooking,
  verifyBookingPayment,
  markBookingPaymentFailed,
  retryBookingPayment,
  handleRazorpayWebhook,
  getMyBookings,
  getBookingDetails,
  cancelBooking,
  verifyBooking,
} = require('../controllers/bookingController');
const { authenticate } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
  createBookingValidator,
  verifyPaymentValidator,
  paymentFailureValidator,
  retryPaymentValidator,
} = require('../middleware/validators/bookingValidator');

const router = express.Router();

// Public payment method discovery and signed Razorpay webhook
router.get('/payment-methods', getPaymentMethods);
router.post('/webhook/razorpay', handleRazorpayWebhook);

router.use(authenticate);

router.post('/', createBookingValidator, validateRequest, createBooking);
router.post('/verify', verifyBooking);
router.get('/my', getMyBookings);
router.get('/:id', getBookingDetails);
router.post('/:id/payment/verify', verifyPaymentValidator, validateRequest, verifyBookingPayment);
router.post('/:id/payment/fail', paymentFailureValidator, validateRequest, markBookingPaymentFailed);
router.post('/:id/payment/retry', retryPaymentValidator, validateRequest, retryBookingPayment);
router.patch('/:id/cancel', cancelBooking);

module.exports = router;
