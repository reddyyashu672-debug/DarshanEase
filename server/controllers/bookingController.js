const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const bookingService = require('../services/bookingService');

/**
 * @desc    Return supported and account-enabled Indian payment methods from Razorpay
 * @route   GET /api/bookings/payment-methods
 * @access  Public
 */
const getPaymentMethods = asyncHandler(async (_req, res) => {
  const result = await bookingService.getAvailablePaymentMethods();
  return sendSuccess(res, 200, 'Supported Razorpay payment methods fetched successfully', result);
});

/**
 * @desc    Create a new darshan booking (confirms Free immediately or initializes Razorpay Test order)
 * @route   POST /api/bookings
 * @access  Private
 */
const createBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.createBooking(req.user._id, req.body);
  const message = result.requiresPayment
    ? 'Booking reserved pending Razorpay Test payment verification.'
    : 'Free darshan booking confirmed successfully';

  return sendSuccess(res, 201, message, result);
});

/**
 * @desc    Verify Razorpay Test payment signature and issue QR pass
 * @route   POST /api/bookings/:id/payment/verify
 * @access  Private (Owner or Admin)
 */
const verifyBookingPayment = asyncHandler(async (req, res) => {
  const result = await bookingService.verifyBookingPayment(
    req.params.id,
    req.user,
    req.body
  );
  return sendSuccess(res, 200, 'Payment verified and darshan booking confirmed', result);
});

/**
 * @desc    Record Razorpay Test payment cancellation or gateway failure cleanly
 * @route   POST /api/bookings/:id/payment/fail
 * @access  Private (Owner or Admin)
 */
const markBookingPaymentFailed = asyncHandler(async (req, res) => {
  const booking = await bookingService.recordPaymentFailureOrCancel(
    req.params.id,
    req.user,
    req.body
  );
  return sendSuccess(res, 200, 'Payment status updated for booking', { booking });
});

/**
 * @desc    Retry or create a Razorpay Test order for an unpaid booking without duplicating the booking
 * @route   POST /api/bookings/:id/payment/retry
 * @access  Private (Owner or Admin)
 */
const retryBookingPayment = asyncHandler(async (req, res) => {
  const result = await bookingService.retryBookingPayment(req.params.id, req.user, {
    preferredPaymentMethod: req.body?.preferredPaymentMethod,
  });
  return sendSuccess(res, 200, 'Payment order ready for Razorpay Test checkout', result);
});

/**
 * @desc    Handle Razorpay webhook events using HMAC raw-body signature verification
 * @route   POST /api/bookings/webhook/razorpay
 * @access  Public (Verified via x-razorpay-signature)
 */
const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  const result = await bookingService.handleRazorpayWebhook({
    rawBody,
    signature,
    parsedBody: req.body,
  });
  return sendSuccess(res, 200, 'Razorpay webhook processed', result);
});

/**
 * @desc    Get bookings for the currently logged-in devotee
 * @route   GET /api/bookings/my
 * @access  Private
 */
const getMyBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.getMyBookings(req.user._id, {
    status: req.query.status,
  });
  return sendSuccess(res, 200, 'Booking history fetched successfully', result);
});

/**
 * @desc    Get single booking details
 * @route   GET /api/bookings/:id
 * @access  Private (Owner, Temple Organizer, or Admin)
 */
const getBookingDetails = asyncHandler(async (req, res) => {
  const booking = await bookingService.getBookingById(req.params.id, req.user);
  return sendSuccess(res, 200, 'Booking details fetched successfully', {
    booking,
  });
});

/**
 * @desc    Cancel a booking
 * @route   PATCH /api/bookings/:id/cancel
 * @access  Private (Owner or Admin)
 */
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.cancelBooking(req.params.id, req.user);
  return sendSuccess(res, 200, 'Booking cancelled successfully', { booking });
});

/**
 * @desc    Verify a booking QR payload or code + verification reference
 * @route   POST /api/bookings/verify
 * @access  Private (Owner, Temple Organizer, or Admin)
 */
const verifyBooking = asyncHandler(async (req, res) => {
  const result = await bookingService.verifyBookingQr(req.body, req.user);
  return sendSuccess(
    res,
    200,
    result.valid ? 'Booking QR verified' : 'Booking QR verification failed',
    result
  );
});

module.exports = {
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
};
