const crypto = require('crypto');
const { Booking, Temple, DarshanService } = require('../models');
const ApiError = require('../utils/ApiError');
const { env } = require('../config/env');
const {
  ALLOWED_PREFERRED_METHODS,
  getRazorpayClient,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  fetchRazorpayPaymentDetails,
  normalizeRazorpayPaymentDetails,
  fetchGatewayPaymentMethods,
} = require('../config/razorpay');

const normalizePreferredMethod = (method) => {
  const cleaned = typeof method === 'string' ? method.trim().toLowerCase() : '';
  return ALLOWED_PREFERRED_METHODS.includes(cleaned) ? cleaned : 'all';
};

const POPULATE_TEMPLE_FIELDS = 'name deity religion category location timings images organizer';
const POPULATE_SERVICE_FIELDS = 'name type durationMinutes convenienceFeePercent currency price';
const PENDING_HOLD_WINDOW_MS = 15 * 60 * 1000;
const ALL_BOOKING_STATUSES = [
  'PendingPayment',
  'Confirmed',
  'PaymentFailed',
  'Cancelled',
  'Completed',
];

/**
 * Normalizes a date input to midnight UTC for consistent daily capacity checks.
 */
const normalizeDateOnly = (dateInput) => {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, 'Invalid darshan date provided.');
  }
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

/**
 * Generates a unique booking reference code like DE-20261215-A1B2C3.
 */
const generateBookingCode = () => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DE-${y}${m}${d}-${suffix}`;
};

/**
 * Authoritatively computes booking subtotal, convenience charges, and Free vs Paid status.
 * Free services (price === 0) incur zero convenience charge and zero total amount.
 */
const computeBookingCharges = (service, qty) => {
  const pricePerTicket = Number(service.price) || 0;
  const isFreeBooking = pricePerTicket === 0;
  const currency = (service.currency || 'INR').trim().toUpperCase();

  if (isFreeBooking) {
    return {
      pricePerTicket: 0,
      subtotal: 0,
      convenienceCharge: 0,
      totalAmount: 0,
      currency,
      isFreeBooking: true,
      bookingType: 'Free',
    };
  }

  const subtotal = Number((pricePerTicket * qty).toFixed(2));
  const convenienceCharge = Number(
    ((subtotal * (Number(service.convenienceFeePercent) || 0)) / 100).toFixed(2)
  );
  const totalAmount = Number((subtotal + convenienceCharge).toFixed(2));

  return {
    pricePerTicket,
    subtotal,
    convenienceCharge,
    totalAmount,
    currency,
    isFreeBooking: totalAmount === 0,
    bookingType: totalAmount === 0 ? 'Free' : 'Paid',
  };
};

/**
 * Generates HMAC verification token and structured QR pass payload.
 * Must only be called once booking confirmation / payment verification succeeds.
 */
const buildPassArtifacts = ({
  bookingCode,
  devoteeId,
  templeId,
  templeName,
  darshanType,
  darshanDate,
  timeSlot,
  ticketQuantity,
  visitorName,
  bookingType,
}) => {
  const normalizedDate = normalizeDateOnly(darshanDate);
  const verificationToken = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(
      `${bookingCode}:${devoteeId.toString()}:${templeId.toString()}:${normalizedDate.toISOString()}:${ticketQuantity}`
    )
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();

  const qrPayload = JSON.stringify({
    bookingCode,
    verificationRef: verificationToken,
    bookingType,
    templeId: templeId.toString(),
    temple: templeName,
    darshanType,
    darshanDate: normalizedDate.toISOString().split('T')[0],
    timeSlot,
    tickets: ticketQuantity,
    devotee: visitorName,
  });

  return { verificationToken, qrPayload };
};

/**
 * Fetches a fully populated lean booking document for API responses.
 */
const populateBookingById = (bookingId) =>
  Booking.findById(bookingId)
    .populate('temple', POPULATE_TEMPLE_FIELDS)
    .populate('darshanService', POPULATE_SERVICE_FIELDS)
    .populate('devotee', 'name email phone')
    .lean();

/**
 * Checks remaining daily capacity for a darshan service on a specific date.
 * Counts confirmed, completed, and active recent pending-payment reservations.
 */
const assertRemainingSlotCapacity = async ({
  service,
  normalizedDate,
  qty,
  excludeBookingId = null,
}) => {
  const nextDay = new Date(normalizedDate.getTime() + 24 * 60 * 60 * 1000);
  const holdCutoff = new Date(Date.now() - PENDING_HOLD_WINDOW_MS);

  const matchQuery = {
    darshanService: service._id,
    darshanDate: { $gte: normalizedDate, $lt: nextDay },
    $or: [
      { status: { $in: ['Confirmed', 'Completed'] } },
      { status: 'PendingPayment', createdAt: { $gte: holdCutoff } },
    ],
  };

  if (excludeBookingId) {
    matchQuery._id = { $ne: excludeBookingId };
  }

  const existingBookings = await Booking.aggregate([
    { $match: matchQuery },
    { $group: { _id: null, bookedTickets: { $sum: '$ticketQuantity' } } },
  ]);

  const alreadyBooked = existingBookings[0]?.bookedTickets || 0;
  const remainingSlots = service.availableSlots - alreadyBooked;
  if (qty > remainingSlots) {
    throw new ApiError(
      409,
      remainingSlots > 0
        ? `Only ${remainingSlots} slot(s) remaining for this darshan on the selected date.`
        : 'No slots remaining for this darshan on the selected date.'
    );
  }
};

/**
 * Builds frontend-safe Razorpay Test Checkout order metadata (never includes secrets).
 */
const buildPaymentOrderPayload = (booking, keyIdOverride) => ({
  orderId: booking.payment?.razorpayOrderId,
  amount: Math.round(Number(booking.totalAmount) * 100),
  currency: booking.payment?.currency || 'INR',
  keyId: keyIdOverride || env.razorpayKeyId,
  preferredMethod: booking.payment?.preferredMethod || 'all',
  mode: 'test',
});

/**
 * Creates a Razorpay Test order via SDK (or injected client during automated tests).
 */
const createRazorpayOrder = async (
  {
    bookingCode,
    totalAmount,
    currency,
    templeId,
    devoteeId,
    serviceId,
    preferredMethod = 'all',
    receiptSuffix = '',
  },
  razorpayClientOverride = null
) => {
  const client = razorpayClientOverride || getRazorpayClient();
  const amountPaise = Math.round(Number(totalAmount) * 100);
  const receipt = `${bookingCode}${receiptSuffix}`.slice(0, 40);

  try {
    return await client.orders.create({
      amount: amountPaise,
      currency,
      receipt,
      notes: {
        bookingCode,
        templeId: templeId.toString(),
        devoteeId: devoteeId.toString(),
        serviceId: serviceId.toString(),
        preferredMethod,
        environment: 'test',
      },
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const gatewayMsg =
      err?.error?.description || err?.message || 'Unable to initialize Razorpay Test order.';
    throw new ApiError(502, `Payment gateway error: ${gatewayMsg}`);
  }
};

/**
 * Verifies devotee or admin ownership of a booking.
 */
const assertBookingActorAuthorized = (booking, user, actionLabel = 'manage') => {
  const devoteeId = booking.devotee?._id?.toString() || booking.devotee?.toString();
  const isOwner = devoteeId === user._id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw new ApiError(403, `You are not authorized to ${actionLabel} this booking.`);
  }
};

/**
 * Creates a darshan booking:
 * - Free (totalAmount === 0): Confirms immediately and issues QR pass without payment.
 * - Paid (totalAmount > 0): Creates a Razorpay Test order and holds status in PendingPayment
 *   until backend payment signature or webhook verification succeeds.
 */
const createBooking = async (userId, payload, options = {}) => {
  const {
    templeId,
    darshanServiceId,
    darshanDate,
    timeSlot,
    ticketQuantity,
    devoteeDetails,
    preferredPaymentMethod,
    clientRequestId,
  } = payload;

  const preferredMethod = normalizePreferredMethod(preferredPaymentMethod);

  const trimmedRequestId =
    clientRequestId && typeof clientRequestId === 'string' && clientRequestId.trim()
      ? clientRequestId.trim()
      : undefined;

  if (trimmedRequestId) {
    const existingDuplicate = await Booking.findOne({
      devotee: userId,
      clientRequestId: trimmedRequestId,
    })
      .populate('temple', POPULATE_TEMPLE_FIELDS)
      .populate('darshanService', POPULATE_SERVICE_FIELDS)
      .lean();

    if (existingDuplicate) {
      if (
        existingDuplicate.isFreeBooking ||
        existingDuplicate.status === 'Confirmed' ||
        existingDuplicate.status === 'Completed'
      ) {
        return {
          booking: existingDuplicate,
          requiresPayment: false,
          paymentOrder: null,
        };
      }
      if (
        existingDuplicate.status === 'PendingPayment' &&
        existingDuplicate.payment?.razorpayOrderId
      ) {
        return {
          booking: existingDuplicate,
          requiresPayment: true,
          paymentOrder: buildPaymentOrderPayload(existingDuplicate, options.keyId),
        };
      }
      throw new ApiError(
        409,
        'A booking for this submission already exists. Open My Bookings to retry payment or start a new booking.'
      );
    }
  }

  const qty = Number(ticketQuantity);
  const normalizedDate = normalizeDateOnly(darshanDate);

  const today = new Date();
  const todayUtc = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  );
  if (normalizedDate < todayUtc) {
    throw new ApiError(400, 'Darshan date cannot be in the past.');
  }

  const temple = await Temple.findOne({ _id: templeId, isActive: true });
  if (!temple) {
    throw new ApiError(404, 'Selected temple was not found or is inactive.');
  }

  if (temple.verificationStatus !== 'verified' || !temple.darshanAvailability) {
    throw new ApiError(400, 'Online darshan booking is not enabled for this temple yet.');
  }

  const service = await DarshanService.findOne({
    _id: darshanServiceId,
    temple: temple._id,
    isActive: true,
  });
  if (!service) {
    throw new ApiError(404, 'Selected darshan service was not found for this temple.');
  }

  if (
    Array.isArray(service.timeSlots) &&
    service.timeSlots.length > 0 &&
    !service.timeSlots.includes(timeSlot.trim())
  ) {
    throw new ApiError(400, 'Selected time slot is not available for this darshan service.');
  }

  await assertRemainingSlotCapacity({ service, normalizedDate, qty });

  const charges = computeBookingCharges(service, qty);
  const bookingCode = generateBookingCode();

  let razorpayOrder = null;
  if (!charges.isFreeBooking) {
    razorpayOrder = await createRazorpayOrder(
      {
        bookingCode,
        totalAmount: charges.totalAmount,
        currency: charges.currency,
        templeId: temple._id,
        devoteeId: userId,
        serviceId: service._id,
        preferredMethod,
      },
      options.razorpayClient
    );
  }

  const passArtifacts = charges.isFreeBooking
    ? buildPassArtifacts({
        bookingCode,
        devoteeId: userId,
        templeId: temple._id,
        templeName: temple.name,
        darshanType: service.type,
        darshanDate: normalizedDate,
        timeSlot: timeSlot.trim(),
        ticketQuantity: qty,
        visitorName: devoteeDetails.fullName.trim(),
        bookingType: charges.bookingType,
      })
    : {};

  const booking = await Booking.create({
    bookingCode,
    devotee: userId,
    temple: temple._id,
    darshanService: service._id,
    darshanType: service.type,
    darshanDate: normalizedDate,
    timeSlot: timeSlot.trim(),
    devoteeDetails: {
      fullName: devoteeDetails.fullName.trim(),
      email: devoteeDetails.email.trim().toLowerCase(),
      phone: devoteeDetails.phone.trim(),
      age: devoteeDetails.age ? Number(devoteeDetails.age) : undefined,
      idProofType: devoteeDetails.idProofType || 'Aadhaar',
      idProofNumber: devoteeDetails.idProofNumber?.trim() || undefined,
    },
    ticketQuantity: qty,
    pricePerTicket: charges.pricePerTicket,
    subtotal: charges.subtotal,
    convenienceCharge: charges.convenienceCharge,
    totalAmount: charges.totalAmount,
    isFreeBooking: charges.isFreeBooking,
    bookingType: charges.bookingType,
    status: charges.isFreeBooking ? 'Confirmed' : 'PendingPayment',
    payment: charges.isFreeBooking
      ? {
          mode: 'free',
          paymentStatus: 'NotRequired',
          gateway: 'none',
          currency: charges.currency,
          amountPaid: 0,
        }
      : {
          mode: 'razorpay_test',
          paymentStatus: 'Pending',
          gateway: 'razorpay',
          currency: charges.currency,
          preferredMethod,
          razorpayOrderId: razorpayOrder.id,
          amountPaid: 0,
        },
    ...passArtifacts,
    clientRequestId: trimmedRequestId,
  });

  const populatedBooking = await populateBookingById(booking._id);

  return {
    booking: populatedBooking,
    requiresPayment: !charges.isFreeBooking,
    paymentOrder: charges.isFreeBooking
      ? null
      : buildPaymentOrderPayload(populatedBooking, options.keyId),
  };
};

/**
 * Verifies Razorpay TEST MODE payment signature on the backend and confirms the booking + QR pass.
 */
const verifyBookingPayment = async (bookingId, user, payload, options = {}) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = payload;

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  assertBookingActorAuthorized(booking, user, 'verify payment for');

  if (booking.isFreeBooking || booking.totalAmount === 0) {
    throw new ApiError(400, 'Free darshan bookings do not require payment verification.');
  }

  if (booking.status === 'Cancelled') {
    throw new ApiError(400, 'Cancelled bookings cannot be paid or verified.');
  }

  // Prevent duplicate payment processing while keeping identical retries idempotent
  if (booking.status === 'Confirmed' && booking.payment?.paymentStatus === 'Paid') {
    if (booking.payment.razorpayPaymentId === razorpay_payment_id) {
      return {
        booking: await populateBookingById(booking._id),
        alreadyVerified: true,
      };
    }
    throw new ApiError(409, 'Duplicate payment detected: this booking is already confirmed and paid.');
  }

  // Ensure the same Razorpay payment ID cannot be reused across two separate bookings
  const conflictingBooking = await Booking.findOne({
    'payment.razorpayPaymentId': razorpay_payment_id,
    _id: { $ne: booking._id },
  })
    .select('bookingCode')
    .lean();

  if (conflictingBooking) {
    throw new ApiError(
      409,
      'Duplicate payment transaction detected: this payment ID is already linked to another booking.'
    );
  }

  if (booking.payment?.razorpayOrderId !== razorpay_order_id) {
    throw new ApiError(400, 'Razorpay order ID does not match this booking.');
  }

  const signatureValid = verifyRazorpayPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
    keySecret: options.keySecret || env.razorpayKeySecret,
  });

  if (!signatureValid) {
    booking.status = 'PaymentFailed';
    booking.payment.paymentStatus = 'Failed';
    booking.payment.failureCode = 'INVALID_SIGNATURE';
    booking.payment.failureReason = 'Razorpay payment signature verification failed.';
    await booking.save();
    throw new ApiError(
      400,
      'Payment signature verification failed. Booking confirmation and QR pass were not issued.'
    );
  }

  const [temple, service] = await Promise.all([
    Temple.findById(booking.temple).lean(),
    DarshanService.findById(booking.darshanService).lean(),
  ]);

  if (!temple || !service) {
    throw new ApiError(404, 'Associated temple or darshan service could not be found.');
  }

  await assertRemainingSlotCapacity({
    service,
    normalizedDate: normalizeDateOnly(booking.darshanDate),
    qty: booking.ticketQuantity,
    excludeBookingId: booking._id,
  });

  const passArtifacts = buildPassArtifacts({
    bookingCode: booking.bookingCode,
    devoteeId: booking.devotee,
    templeId: temple._id,
    templeName: temple.name,
    darshanType: booking.darshanType,
    darshanDate: booking.darshanDate,
    timeSlot: booking.timeSlot,
    ticketQuantity: booking.ticketQuantity,
    visitorName: booking.devoteeDetails?.fullName || 'Devotee',
    bookingType: booking.bookingType || 'Paid',
  });

  const methodMetadata = await fetchRazorpayPaymentDetails(
    razorpay_payment_id,
    booking.payment?.preferredMethod || 'all',
    options.razorpayClient
  );

  booking.status = 'Confirmed';
  booking.payment.paymentStatus = 'Paid';
  booking.payment.method = methodMetadata.method;
  booking.payment.methodLabel = methodMetadata.methodLabel;
  booking.payment.methodDetails = methodMetadata.methodDetails;
  booking.payment.razorpayPaymentId = razorpay_payment_id;
  booking.payment.razorpaySignature = razorpay_signature;
  booking.payment.amountPaid = booking.totalAmount;
  booking.payment.paidAt = new Date();
  booking.payment.failureCode = '';
  booking.payment.failureReason = '';
  booking.verificationToken = passArtifacts.verificationToken;
  booking.qrPayload = passArtifacts.qrPayload;

  await booking.save();

  return {
    booking: await populateBookingById(booking._id),
    alreadyVerified: false,
  };
};

/**
 * Records a Razorpay payment failure or user-initiated modal dismissal without confirming the booking.
 */
const recordPaymentFailureOrCancel = async (
  bookingId,
  user,
  { cancelled = false, code = '', reason = '' } = {}
) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  assertBookingActorAuthorized(booking, user, 'update payment status for');

  if (booking.status === 'Confirmed' && booking.payment?.paymentStatus === 'Paid') {
    throw new ApiError(409, 'Booking is already paid and confirmed.');
  }

  if (booking.status === 'Cancelled') {
    throw new ApiError(400, 'Cancelled bookings cannot be updated.');
  }

  booking.status = cancelled ? 'PendingPayment' : 'PaymentFailed';
  booking.payment.paymentStatus = cancelled ? 'Cancelled' : 'Failed';
  booking.payment.failureCode = (code || (cancelled ? 'CHECKOUT_CANCELLED' : 'PAYMENT_FAILED')).trim();
  booking.payment.failureReason = (
    reason ||
    (cancelled
      ? 'Payment modal was closed before completing Razorpay Test checkout.'
      : 'Razorpay Test payment failed.')
  ).trim();
  booking.verificationToken = undefined;
  booking.qrPayload = undefined;

  await booking.save();
  return populateBookingById(booking._id);
};

/**
 * Issues a fresh Razorpay Test order for an unpaid booking to retry payment safely
 * without duplicating the Booking record.
 */
const retryBookingPayment = async (bookingId, user, options = {}) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  assertBookingActorAuthorized(booking, user, 'retry payment for');

  if (booking.isFreeBooking || booking.totalAmount === 0) {
    throw new ApiError(400, 'Free darshan bookings do not require payment.');
  }

  if (booking.status === 'Confirmed' && booking.payment?.paymentStatus === 'Paid') {
    throw new ApiError(409, 'This booking has already been paid and confirmed.');
  }

  if (booking.status === 'Cancelled' || booking.status === 'Completed') {
    throw new ApiError(400, `Cannot retry payment for a ${booking.status.toLowerCase()} booking.`);
  }

  const service = await DarshanService.findById(booking.darshanService).lean();
  if (!service || !service.isActive) {
    throw new ApiError(404, 'Darshan service is no longer active for retry.');
  }

  await assertRemainingSlotCapacity({
    service,
    normalizedDate: normalizeDateOnly(booking.darshanDate),
    qty: booking.ticketQuantity,
    excludeBookingId: booking._id,
  });

  const preferredMethod = options.preferredPaymentMethod
    ? normalizePreferredMethod(options.preferredPaymentMethod)
    : booking.payment?.preferredMethod || 'all';

  const razorpayOrder = await createRazorpayOrder(
    {
      bookingCode: booking.bookingCode,
      totalAmount: booking.totalAmount,
      currency: booking.payment?.currency || 'INR',
      templeId: booking.temple,
      devoteeId: booking.devotee,
      serviceId: booking.darshanService,
      preferredMethod,
      receiptSuffix: `-R${Date.now().toString().slice(-4)}`,
    },
    options.razorpayClient
  );

  booking.status = 'PendingPayment';
  booking.payment.mode = 'razorpay_test';
  booking.payment.paymentStatus = 'Pending';
  booking.payment.gateway = 'razorpay';
  booking.payment.preferredMethod = preferredMethod;
  booking.payment.razorpayOrderId = razorpayOrder.id;
  booking.payment.failureCode = '';
  booking.payment.failureReason = '';
  booking.verificationToken = undefined;
  booking.qrPayload = undefined;

  await booking.save();

  const populatedBooking = await populateBookingById(booking._id);

  return {
    booking: populatedBooking,
    requiresPayment: true,
    paymentOrder: buildPaymentOrderPayload(populatedBooking, options.keyId),
  };
};

/**
 * Verifies Razorpay webhook HMAC signature and reconciles payment status idempotently.
 */
const handleRazorpayWebhook = async ({ rawBody, signature, parsedBody, webhookSecret }) => {
  const secretToUse = webhookSecret || env.razorpayWebhookSecret;
  if (!secretToUse) {
    throw new ApiError(
      503,
      'Razorpay webhook secret is not configured on the server.'
    );
  }

  const signatureValid = verifyRazorpayWebhookSignature({
    rawBody,
    signature,
    webhookSecret: secretToUse,
  });

  if (!signatureValid) {
    throw new ApiError(401, 'Invalid Razorpay webhook signature.');
  }

  const event = parsedBody || JSON.parse(rawBody.toString('utf8'));
  const eventType = event?.event || '';
  const paymentEntity = event?.payload?.payment?.entity || {};
  const orderEntity = event?.payload?.order?.entity || {};
  const orderId = paymentEntity.order_id || orderEntity.id;
  const paymentId = paymentEntity.id;

  if (!orderId) {
    return { received: true, ignored: true, reason: 'Webhook event did not contain an order ID.' };
  }

  const booking = await Booking.findOne({ 'payment.razorpayOrderId': orderId });
  if (!booking) {
    return { received: true, ignored: true, reason: 'Order ID not matched to a DarshanEase booking.' };
  }

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    if (booking.status === 'Confirmed' && booking.payment?.paymentStatus === 'Paid') {
      if (paymentId && booking.payment.razorpayPaymentId && booking.payment.razorpayPaymentId !== paymentId) {
        return {
          received: true,
          duplicateRejected: true,
          bookingId: booking._id,
        };
      }
      booking.payment.webhookVerified = true;
      await booking.save();
      return { received: true, idempotent: true, bookingId: booking._id };
    }

    const expectedPaise = Math.round(Number(booking.totalAmount) * 100);
    const capturedPaise = Number(paymentEntity.amount || orderEntity.amount_paid || 0);
    if (capturedPaise > 0 && capturedPaise < expectedPaise) {
      booking.status = 'PaymentFailed';
      booking.payment.paymentStatus = 'Failed';
      booking.payment.failureCode = 'AMOUNT_MISMATCH';
      booking.payment.failureReason = 'Captured webhook amount was lower than booking total.';
      booking.payment.webhookVerified = true;
      await booking.save();
      return { received: true, bookingId: booking._id, status: booking.status };
    }

    if (paymentId) {
      const duplicatePayment = await Booking.findOne({
        'payment.razorpayPaymentId': paymentId,
        _id: { $ne: booking._id },
      })
        .select('_id')
        .lean();
      if (duplicatePayment) {
        return { received: true, duplicateRejected: true, bookingId: booking._id };
      }
    }

    const temple = await Temple.findById(booking.temple).lean();
    const passArtifacts = buildPassArtifacts({
      bookingCode: booking.bookingCode,
      devoteeId: booking.devotee,
      templeId: booking.temple,
      templeName: temple?.name || 'Sacred Place',
      darshanType: booking.darshanType,
      darshanDate: booking.darshanDate,
      timeSlot: booking.timeSlot,
      ticketQuantity: booking.ticketQuantity,
      visitorName: booking.devoteeDetails?.fullName || 'Devotee',
      bookingType: booking.bookingType || 'Paid',
    });

    const methodMetadata = normalizeRazorpayPaymentDetails(
      paymentEntity,
      booking.payment?.preferredMethod || 'all'
    );

    booking.status = 'Confirmed';
    booking.payment.paymentStatus = 'Paid';
    booking.payment.method = methodMetadata.method;
    booking.payment.methodLabel = methodMetadata.methodLabel;
    booking.payment.methodDetails = methodMetadata.methodDetails;
    if (paymentId) booking.payment.razorpayPaymentId = paymentId;
    booking.payment.amountPaid = booking.totalAmount;
    booking.payment.paidAt = booking.payment.paidAt || new Date();
    booking.payment.failureCode = '';
    booking.payment.failureReason = '';
    booking.payment.webhookVerified = true;
    booking.verificationToken = booking.verificationToken || passArtifacts.verificationToken;
    booking.qrPayload = booking.qrPayload || passArtifacts.qrPayload;

    await booking.save();
    return { received: true, confirmed: true, bookingId: booking._id };
  }

  if (eventType === 'payment.failed') {
    if (booking.status !== 'Confirmed' && booking.payment?.paymentStatus !== 'Paid') {
      booking.status = 'PaymentFailed';
      booking.payment.paymentStatus = 'Failed';
      booking.payment.failureCode = paymentEntity.error_code || 'GATEWAY_FAILED';
      booking.payment.failureReason =
        paymentEntity.error_description || 'Payment failed at Razorpay gateway.';
      booking.payment.webhookVerified = true;
      await booking.save();
    }
    return { received: true, bookingId: booking._id, status: booking.status };
  }

  return { received: true, ignored: true, eventType };
};

/**
 * Lists all bookings belonging to the authenticated devotee along with dashboard stats.
 */
const getMyBookings = async (userId, { status = '' } = {}) => {
  const query = { devotee: userId };
  if (status && ALL_BOOKING_STATUSES.includes(status)) {
    query.status = status;
  }

  const [bookings, allUserBookings] = await Promise.all([
    Booking.find(query)
      .populate('temple', 'name deity location timings images')
      .populate('darshanService', 'name type durationMinutes price')
      .sort({ createdAt: -1 })
      .lean(),
    Booking.find({ devotee: userId })
      .select('status darshanDate ticketQuantity totalAmount isFreeBooking payment.paymentStatus')
      .lean(),
  ]);

  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );

  const summary = allUserBookings.reduce(
    (acc, item) => {
      acc.totalBookings += 1;
      if (item.status === 'Confirmed') {
        acc.confirmedCount += 1;
        if (new Date(item.darshanDate) >= todayUtc) {
          acc.upcomingCount += 1;
        }
        acc.totalTickets += item.ticketQuantity || 0;
        if (!item.isFreeBooking && item.payment?.paymentStatus === 'Paid') {
          acc.totalSpent = Number((acc.totalSpent + (item.totalAmount || 0)).toFixed(2));
        }
      } else if (item.status === 'Completed') {
        acc.totalTickets += item.ticketQuantity || 0;
        if (!item.isFreeBooking) {
          acc.totalSpent = Number((acc.totalSpent + (item.totalAmount || 0)).toFixed(2));
        }
      } else if (item.status === 'Cancelled') {
        acc.cancelledCount += 1;
      }
      return acc;
    },
    {
      totalBookings: 0,
      confirmedCount: 0,
      upcomingCount: 0,
      cancelledCount: 0,
      totalTickets: 0,
      totalSpent: 0,
    }
  );

  return { bookings, summary };
};

/**
 * Retrieves a single booking after verifying devotee/organizer/admin ownership.
 */
const getBookingById = async (bookingId, user) => {
  const booking = await populateBookingById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  const isOwner = booking.devotee?._id?.toString() === user._id.toString();
  const isTempleOrganizer =
    booking.temple?.organizer?.toString() === user._id.toString();
  const isAdmin = user.role === 'admin';

  if (!isOwner && !isTempleOrganizer && !isAdmin) {
    throw new ApiError(403, 'You are not authorized to view this booking.');
  }

  return booking;
};

/**
 * Cancels a booking after ownership validation.
 */
const cancelBooking = async (bookingId, user) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  assertBookingActorAuthorized(booking, user, 'cancel');

  if (booking.status === 'Cancelled') {
    throw new ApiError(400, 'This booking is already cancelled.');
  }

  if (booking.status === 'Completed') {
    throw new ApiError(400, 'Completed bookings cannot be cancelled.');
  }

  booking.status = 'Cancelled';
  if (booking.payment?.paymentStatus === 'Pending') {
    booking.payment.paymentStatus = 'Cancelled';
  }
  await booking.save();

  return populateBookingById(booking._id);
};

/**
 * Verifies a booking QR payload or bookingCode + verificationRef against MongoDB and HMAC signature.
 * Only Confirmed/Completed bookings with verified payment (or Free) validate as active passes.
 */
const verifyBookingQr = async ({ qrPayload, bookingCode, verificationRef } = {}, user) => {
  let code = typeof bookingCode === 'string' ? bookingCode.trim() : '';
  let ref = typeof verificationRef === 'string' ? verificationRef.trim().toUpperCase() : '';

  if (qrPayload) {
    try {
      const parsed = typeof qrPayload === 'string' ? JSON.parse(qrPayload) : qrPayload;
      code = String(parsed.bookingCode || code).trim();
      ref = String(parsed.verificationRef || ref).trim().toUpperCase();
    } catch {
      throw new ApiError(400, 'Invalid QR payload format.');
    }
  }

  if (!code || !ref) {
    throw new ApiError(400, 'Booking code and verification reference are required.');
  }

  const booking = await Booking.findOne({ bookingCode: code })
    .populate('temple', 'name deity location organizer')
    .populate('darshanService', 'name type')
    .lean();

  if (!booking) {
    return {
      valid: false,
      reason: 'No booking record matches this booking code.',
    };
  }

  const isOwner = booking.devotee?.toString() === user._id.toString();
  const isTempleOrganizer =
    booking.temple?.organizer?.toString() === user._id.toString();
  const isAdmin = user.role === 'admin';

  if (!isOwner && !isTempleOrganizer && !isAdmin) {
    throw new ApiError(403, 'You are not authorized to verify this booking.');
  }

  if (booking.status === 'PendingPayment' || booking.status === 'PaymentFailed') {
    return {
      valid: false,
      reason: 'Payment has not been verified for this booking yet.',
      booking: {
        bookingCode: booking.bookingCode,
        status: booking.status,
        temple: booking.temple?.name,
      },
    };
  }

  if (booking.status === 'Cancelled') {
    return {
      valid: false,
      reason: 'This booking has been cancelled.',
      booking: {
        bookingCode: booking.bookingCode,
        status: booking.status,
        temple: booking.temple?.name,
      },
    };
  }

  if (!booking.isFreeBooking && booking.totalAmount > 0 && booking.payment?.paymentStatus !== 'Paid') {
    return {
      valid: false,
      reason: 'Payment verification record is incomplete for this paid booking.',
    };
  }

  if (!booking.verificationToken) {
    return {
      valid: false,
      reason: 'Verification token has not been issued for this booking.',
    };
  }

  const expectedToken = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(
      `${booking.bookingCode}:${booking.devotee.toString()}:${booking.temple._id.toString()}:${new Date(
        booking.darshanDate
      ).toISOString()}:${booking.ticketQuantity}`
    )
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();

  const refBuf = Buffer.from(ref);
  const expectedBuf = Buffer.from(expectedToken);
  const signatureMatches =
    refBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(refBuf, expectedBuf) &&
    booking.verificationToken === expectedToken;

  if (!signatureMatches) {
    return {
      valid: false,
      reason: 'QR verification signature is invalid or tampered.',
    };
  }

  return {
    valid: true,
    reason: 'Verified authentic DarshanEase booking pass.',
    booking: {
      _id: booking._id,
      bookingCode: booking.bookingCode,
      status: booking.status,
      bookingType: booking.bookingType || (booking.totalAmount === 0 ? 'Free' : 'Paid'),
      darshanType: booking.darshanType,
      darshanDate: booking.darshanDate,
      timeSlot: booking.timeSlot,
      ticketQuantity: booking.ticketQuantity,
      templeName: booking.temple?.name,
      visitorName: booking.devoteeDetails?.fullName,
    },
  };
};

const getAvailablePaymentMethods = () => fetchGatewayPaymentMethods();

module.exports = {
  getAvailablePaymentMethods,
  createBooking,
  verifyBookingPayment,
  recordPaymentFailureOrCancel,
  retryBookingPayment,
  handleRazorpayWebhook,
  getMyBookings,
  getBookingById,
  cancelBooking,
  verifyBookingQr,
  computeBookingCharges,
};
