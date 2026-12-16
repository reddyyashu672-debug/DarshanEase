const { Temple, DarshanService, Booking } = require('../models');
const ApiError = require('../utils/ApiError');
const { syncTempleDarshanPricing } = require('./templeService');
const { buildTempleFieldsFromRequest, toStringArray } = require('../utils/templePayload');

const assertTempleOwnership = async (templeId, user) => {
  const temple = await Temple.findById(templeId);
  if (!temple) {
    throw new ApiError(404, 'Temple not found.');
  }

  const isOwner = temple.organizer?.toString() === user._id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw new ApiError(403, 'You are not authorized to manage this temple.');
  }

  return temple;
};

/**
 * Lists temples submitted or owned by the logged-in organizer.
 */
const getMyTemples = async (organizerId) => {
  const temples = await Temple.find({ organizer: organizerId })
    .sort({ createdAt: -1 })
    .lean();

  const templeIds = temples.map((t) => t._id);
  const services = await DarshanService.find({ temple: { $in: templeIds } }).lean();

  const servicesByTemple = new Map();
  for (const svc of services) {
    const key = svc.temple.toString();
    if (!servicesByTemple.has(key)) servicesByTemple.set(key, []);
    servicesByTemple.get(key).push(svc);
  }

  return temples.map((t) => ({
    ...t,
    services: servicesByTemple.get(t._id.toString()) || [],
  }));
};

/**
 * Submits a new temple by an organizer. Starts in 'pending' verification status.
 */
const createOrganizerTemple = async (organizerId, body, files) => {
  const fields = buildTempleFieldsFromRequest(body, files);
  if (!fields.name || !fields.location?.country) {
    throw new ApiError(400, 'Temple name and country are required.');
  }

  const temple = await Temple.create({
    ...fields,
    organizer: organizerId,
    verificationStatus: 'pending',
    darshanAvailability: false,
    normalDarshanPrice: null,
    vipDarshanPrice: null,
    source: {
      name: 'Organizer Submission',
    },
    isActive: true,
    featured: false,
  });

  return temple;
};

/**
 * Updates an organizer-owned temple.
 */
const updateOrganizerTemple = async (templeId, user, body, files) => {
  const temple = await assertTempleOwnership(templeId, user);
  const fields = buildTempleFieldsFromRequest(body, files);

  const updatableKeys = [
    'name',
    'religion',
    'category',
    'deity',
    'description',
    'history',
    'location',
    'timings',
    'contact',
    'officialWebsite',
    'otherServices',
    'bookingInstructions',
  ];

  for (const key of updatableKeys) {
    if (fields[key] !== undefined) {
      temple[key] = fields[key];
    }
  }

  if (fields.images !== undefined) {
    // Append newly uploaded images if user didn't explicitly replace the images array
    const existing = Array.isArray(temple.images) ? temple.images : [];
    const uploadedOnly =
      Array.isArray(files) && files.length > 0 && body.images === undefined;
    temple.images = uploadedOnly
      ? [...existing, ...fields.images]
      : fields.images;
  }

  await temple.save();
  return temple;
};

/**
 * Lists darshan services for an organizer-owned temple.
 */
const getTempleServicesForOrganizer = async (templeId, user) => {
  await assertTempleOwnership(templeId, user);
  return DarshanService.find({ temple: templeId }).sort({ type: 1, price: 1 }).lean();
};

/**
 * Creates a Normal, VIP, Special, or Aarti darshan service for an owned temple.
 */
const createDarshanService = async (templeId, user, payload) => {
  const temple = await assertTempleOwnership(templeId, user);

  const parsedPrice = Number(payload.price);
  const effectiveFeePercent =
    parsedPrice === 0
      ? 0
      : payload.convenienceFeePercent !== undefined
        ? Number(payload.convenienceFeePercent)
        : 5;

  const timeSlots = toStringArray(payload.timeSlots);
  const service = await DarshanService.create({
    temple: temple._id,
    organizer: temple.organizer || user._id,
    name: payload.name.trim(),
    type: payload.type,
    description: payload.description?.trim() || '',
    price: parsedPrice,
    currency: (payload.currency || 'INR').trim().toUpperCase(),
    convenienceFeePercent: effectiveFeePercent,
    availableSlots: Number(payload.availableSlots),
    timeSlots:
      timeSlots.length > 0
        ? timeSlots
        : ['06:00 AM - 08:00 AM', '09:00 AM - 11:00 AM', '05:00 PM - 07:00 PM'],
    durationMinutes: payload.durationMinutes ? Number(payload.durationMinutes) : 60,
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
  });

  await syncTempleDarshanPricing(temple._id);
  return service;
};

/**
 * Updates an existing darshan service owned by the organizer.
 */
const updateDarshanService = async (serviceId, user, payload) => {
  const service = await DarshanService.findById(serviceId);
  if (!service) {
    throw new ApiError(404, 'Darshan service not found.');
  }

  await assertTempleOwnership(service.temple, user);

  if (payload.name !== undefined) service.name = payload.name.trim();
  if (payload.type !== undefined) service.type = payload.type;
  if (payload.description !== undefined) service.description = payload.description.trim();
  if (payload.price !== undefined) service.price = Number(payload.price);
  if (payload.currency !== undefined) {
    service.currency = payload.currency.trim().toUpperCase();
  }
  if (service.price === 0) {
    service.convenienceFeePercent = 0;
  } else if (payload.convenienceFeePercent !== undefined) {
    service.convenienceFeePercent = Number(payload.convenienceFeePercent);
  }
  if (payload.availableSlots !== undefined) {
    service.availableSlots = Number(payload.availableSlots);
  }
  if (payload.durationMinutes !== undefined) {
    service.durationMinutes = Number(payload.durationMinutes);
  }
  if (payload.timeSlots !== undefined) {
    const parsedSlots = toStringArray(payload.timeSlots);
    if (parsedSlots.length > 0) service.timeSlots = parsedSlots;
  }
  if (payload.isActive !== undefined) {
    service.isActive = payload.isActive === true || payload.isActive === 'true';
  }

  await service.save();
  await syncTempleDarshanPricing(service.temple);
  return service;
};

/**
 * Deletes a darshan service owned by the organizer and updates temple booking availability.
 */
const deleteDarshanService = async (serviceId, user) => {
  const service = await DarshanService.findById(serviceId);
  if (!service) {
    throw new ApiError(404, 'Darshan service not found.');
  }

  await assertTempleOwnership(service.temple, user);
  const templeId = service.temple;
  await service.deleteOne();
  await syncTempleDarshanPricing(templeId);
};

/**
 * Lists bookings for all temples managed by the logged-in organizer.
 */
const getOrganizerBookings = async (organizerId, { templeId = '', status = '' } = {}) => {
  const ownedTemples = await Temple.find({ organizer: organizerId })
    .select('_id name')
    .lean();
  const ownedIds = ownedTemples.map((t) => t._id);

  if (ownedIds.length === 0) {
    return { bookings: [], temples: [] };
  }

  const query = {
    temple: templeId ? templeId : { $in: ownedIds },
  };
  if (templeId && !ownedIds.some((id) => id.toString() === templeId)) {
    throw new ApiError(403, 'You are not authorized to view bookings for this temple.');
  }
  if (
    status &&
    ['PendingPayment', 'Confirmed', 'PaymentFailed', 'Cancelled', 'Completed'].includes(status)
  ) {
    query.status = status;
  }

  const bookings = await Booking.find(query)
    .populate('temple', 'name location')
    .populate('darshanService', 'name type')
    .populate('devotee', 'name email phone')
    .sort({ darshanDate: -1, createdAt: -1 })
    .lean();

  return { bookings, temples: ownedTemples };
};

/**
 * Updates booking status (e.g., Completed or Cancelled) for an organizer-owned temple.
 */
const updateOrganizerBookingStatus = async (bookingId, user, status) => {
  if (!['Confirmed', 'Completed', 'Cancelled'].includes(status)) {
    throw new ApiError(400, 'Invalid booking status.');
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found.');
  }

  await assertTempleOwnership(booking.temple, user);
  booking.status = status;
  await booking.save();

  return Booking.findById(booking._id)
    .populate('temple', 'name location')
    .populate('darshanService', 'name type')
    .lean();
};

module.exports = {
  getMyTemples,
  createOrganizerTemple,
  updateOrganizerTemple,
  getTempleServicesForOrganizer,
  createDarshanService,
  updateDarshanService,
  deleteDarshanService,
  getOrganizerBookings,
  updateOrganizerBookingStatus,
};
