const {
  User,
  Temple,
  DarshanService,
  Booking,
  SacredTaxonomy,
} = require('../models');
const ApiError = require('../utils/ApiError');
const { buildTempleFieldsFromRequest } = require('../utils/templePayload');
const {
  importTempleDataset,
  discoverAndImportFromOpenStreetMap,
} = require('./templeImportService');

const escapeRegex = (val) => val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Returns aggregated platform statistics for the Admin dashboard.
 */
const getPlatformStats = async () => {
  const [
    devoteeCount,
    organizerCount,
    totalTemples,
    verifiedTemples,
    pendingTemples,
    rejectedTemples,
    bookableTemples,
    countriesCount,
    religionsCount,
    bookingStats,
  ] = await Promise.all([
    User.countDocuments({ role: 'devotee' }),
    User.countDocuments({ role: 'organizer' }),
    Temple.countDocuments({}),
    Temple.countDocuments({ verificationStatus: 'verified', isActive: true }),
    Temple.countDocuments({ verificationStatus: 'pending', isActive: true }),
    Temple.countDocuments({ verificationStatus: 'rejected' }),
    Temple.countDocuments({
      verificationStatus: 'verified',
      isActive: true,
      darshanAvailability: true,
    }),
    Temple.distinct('location.country', { isActive: true }),
    Temple.distinct('religion', { isActive: true }),
    Booking.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          tickets: { $sum: '$ticketQuantity' },
          revenue: { $sum: '$totalAmount' },
        },
      },
    ]),
  ]);

  const bookingsSummary = {
    total: 0,
    confirmed: 0,
    cancelled: 0,
    completed: 0,
    totalTickets: 0,
    totalRevenue: 0,
  };

  for (const row of bookingStats) {
    bookingsSummary.total += row.count;
    if (row._id === 'Confirmed') bookingsSummary.confirmed = row.count;
    if (row._id === 'Cancelled') bookingsSummary.cancelled = row.count;
    if (row._id === 'Completed') bookingsSummary.completed = row.count;
    if (row._id !== 'Cancelled') {
      bookingsSummary.totalTickets += row.tickets || 0;
      bookingsSummary.totalRevenue = Number(
        (bookingsSummary.totalRevenue + (row.revenue || 0)).toFixed(2)
      );
    }
  }

  return {
    users: {
      devotees: devoteeCount,
      organizers: organizerCount,
    },
    temples: {
      total: totalTemples,
      verified: verifiedTemples,
      pending: pendingTemples,
      rejected: rejectedTemples,
      bookableOnline: bookableTemples,
      countriesCovered: countriesCount.filter(Boolean).length,
      religionsCovered: religionsCount.filter(Boolean).length,
    },
    bookings: bookingsSummary,
  };
};

/**
 * Lists registered users with optional role and search filters.
 */
const listUsers = async ({ role = '', search = '' } = {}) => {
  const query = {};
  if (role && ['devotee', 'organizer', 'admin'].includes(role)) {
    query.role = role;
  }
  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ name: regex }, { email: regex }, { organizationName: regex }];
  }

  return User.find(query).sort({ createdAt: -1 }).lean();
};

/**
 * Updates user information or active status by Admin.
 */
const updateUserByAdmin = async (userId, payload) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (payload.name !== undefined) user.name = String(payload.name).trim();
  if (payload.phone !== undefined) user.phone = String(payload.phone).trim();
  if (payload.organizationName !== undefined) {
    user.organizationName = String(payload.organizationName).trim();
  }
  if (payload.isActive !== undefined) {
    user.isActive = payload.isActive === true || payload.isActive === 'true';
  }

  await user.save();
  return user.toJSON();
};

/**
 * Lists all sacred places across all verification states, religions, and countries for Admin review.
 */
const listAllTemples = async ({
  search = '',
  country = '',
  city = '',
  religion = '',
  category = '',
  verificationStatus = '',
  source = '',
  isActive = '',
  page = 1,
  limit = 20,
}) => {
  const query = {};

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [
      { name: regex },
      { deity: regex },
      { religion: regex },
      { tradition: regex },
      { category: regex },
      { 'location.country': regex },
      { 'location.city': regex },
    ];
  }
  if (country && country.trim()) {
    query['location.country'] = new RegExp(`^${escapeRegex(country.trim())}$`, 'i');
  }
  if (city && city.trim()) {
    query['location.city'] = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
  }
  if (religion && religion.trim()) {
    query.religion = new RegExp(`^${escapeRegex(religion.trim())}$`, 'i');
  }
  if (category && category.trim()) {
    query.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }
  if (
    verificationStatus &&
    ['pending', 'verified', 'rejected'].includes(verificationStatus)
  ) {
    query.verificationStatus = verificationStatus;
  }
  if (source && source.trim()) {
    query['source.name'] = new RegExp(escapeRegex(source.trim()), 'i');
  }
  if (isActive === 'true' || isActive === 'false') {
    query.isActive = isActive === 'true';
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [temples, total, countries, cities, religions, categories] = await Promise.all([
    Temple.find(query)
      .populate('organizer', 'name email organizationName')
      .populate('submittedBy', 'name email role')
      .populate('verifiedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Temple.countDocuments(query),
    Temple.distinct('location.country'),
    Temple.distinct('location.city'),
    Temple.distinct('religion'),
    Temple.distinct('category'),
  ]);

  return {
    temples,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
    filters: {
      countries: countries.filter(Boolean).sort(),
      cities: cities.filter(Boolean).sort(),
      religions: religions.filter(Boolean).sort(),
      categories: categories.filter(Boolean).sort(),
    },
  };
};

/**
 * Admin creates a new global temple record directly.
 */
const createTempleByAdmin = async (adminUserId, body, files) => {
  const fields = buildTempleFieldsFromRequest(body, files);
  if (!fields.name || !fields.location?.country) {
    throw new ApiError(400, 'Temple name and country are required.');
  }

  const status = ['pending', 'verified', 'rejected'].includes(
    body.verificationStatus
  )
    ? body.verificationStatus
    : 'verified';

  const temple = await Temple.create({
    ...fields,
    organizer: body.organizer || adminUserId,
    verificationStatus: status,
    verifiedBy: status === 'verified' ? adminUserId : null,
    lastVerifiedAt: status === 'verified' ? new Date() : null,
    source: {
      name: body.sourceName || 'Admin Directory Entry',
    },
    isActive: fields.isActive ?? true,
  });

  return temple;
};

/**
 * Admin updates any temple record.
 */
const updateTempleByAdmin = async (templeId, adminUserId, body, files) => {
  const temple = await Temple.findById(templeId);
  if (!temple) {
    throw new ApiError(404, 'Temple not found.');
  }

  const fields = buildTempleFieldsFromRequest(body, files);
  const updatable = [
    'name',
    'religion',
    'tradition',
    'category',
    'deity',
    'description',
    'history',
    'location',
    'timings',
    'contact',
    'officialWebsite',
    'accessibility',
    'visitorGuidelines',
    'communityPrivacy',
    'otherServices',
    'bookingInstructions',
    'featured',
    'isActive',
  ];

  for (const key of updatable) {
    if (fields[key] !== undefined) {
      temple[key] = fields[key];
    }
  }

  if (fields.images !== undefined) {
    const existing = Array.isArray(temple.images) ? temple.images : [];
    const uploadedOnly =
      Array.isArray(files) && files.length > 0 && body.images === undefined;
    temple.images = uploadedOnly
      ? [...existing, ...fields.images]
      : fields.images;
  }

  if (
    body.verificationStatus &&
    ['pending', 'verified', 'rejected'].includes(body.verificationStatus)
  ) {
    temple.verificationStatus = body.verificationStatus;
    if (body.verificationStatus === 'verified') {
      temple.verifiedBy = adminUserId;
      temple.lastVerifiedAt = new Date();
      temple.rejectionReason = '';
    }
  }

  await temple.save();
  return temple;
};

/**
 * Soft-deactivates or permanently deletes a temple record.
 */
const deleteOrDeactivateTemple = async (templeId, { hard = false } = {}) => {
  const temple = await Temple.findById(templeId);
  if (!temple) {
    throw new ApiError(404, 'Temple not found.');
  }

  if (hard) {
    const existingBookings = await Booking.countDocuments({ temple: temple._id });
    if (existingBookings > 0) {
      throw new ApiError(
        409,
        'Cannot permanently delete a temple with existing bookings. Deactivate it instead.'
      );
    }
    await DarshanService.deleteMany({ temple: temple._id });
    await temple.deleteOne();
    return { deleted: true, templeId };
  }

  temple.isActive = false;
  temple.darshanAvailability = false;
  await temple.save();
  return { deactivated: true, temple };
};

/**
 * Verifies or rejects an organizer submission or imported temple record.
 */
const verifyTemple = async (templeId, adminUserId, { status, rejectionReason = '' }) => {
  const temple = await Temple.findById(templeId);
  if (!temple) {
    throw new ApiError(404, 'Temple not found.');
  }

  temple.verificationStatus = status;
  if (status === 'verified') {
    temple.verifiedBy = adminUserId;
    temple.lastVerifiedAt = new Date();
    temple.rejectionReason = '';
  } else if (status === 'rejected') {
    temple.rejectionReason = rejectionReason.trim() || 'Details could not be verified.';
    temple.darshanAvailability = false;
  }

  await temple.save();
  return temple;
};

/**
 * Finds potential duplicate temples grouped by normalized name and country.
 */
const findPotentialDuplicates = async () => {
  return Temple.aggregate([
    {
      $group: {
        _id: {
          name: { $toLower: { $trim: { input: '$name' } } },
          country: { $toLower: { $trim: { input: '$location.country' } } },
        },
        count: { $sum: 1 },
        records: {
          $push: {
            _id: '$_id',
            name: '$name',
            city: '$location.city',
            country: '$location.country',
            verificationStatus: '$verificationStatus',
            source: '$source.name',
            isActive: '$isActive',
          },
        },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $sort: { count: -1 } },
  ]);
};

/**
 * Lists managed religions and categories for Admin management.
 */
const listTaxonomy = async (kind = '') => {
  const query = {};
  if (kind && ['religion', 'category'].includes(kind)) {
    query.kind = kind;
  }
  return SacredTaxonomy.find(query).sort({ kind: 1, name: 1 }).lean();
};

/**
 * Creates a religion or sacred place category in SacredTaxonomy.
 */
const createTaxonomyItem = async ({ kind, name, description = '' }) => {
  const cleanName = name.trim();
  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const existing = await SacredTaxonomy.findOne({ kind, slug });
  if (existing) {
    throw new ApiError(409, `${cleanName} already exists under ${kind}.`);
  }

  return SacredTaxonomy.create({
    kind,
    name: cleanName,
    slug,
    description: description.trim(),
    isActive: true,
  });
};

/**
 * Updates an existing SacredTaxonomy item.
 */
const updateTaxonomyItem = async (id, payload) => {
  const item = await SacredTaxonomy.findById(id);
  if (!item) {
    throw new ApiError(404, 'Taxonomy item not found.');
  }
  if (payload.name !== undefined) {
    item.name = String(payload.name).trim();
    item.slug = item.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }
  if (payload.description !== undefined) {
    item.description = String(payload.description).trim();
  }
  if (payload.isActive !== undefined) {
    item.isActive = payload.isActive === true || payload.isActive === 'true';
  }
  await item.save();
  return item;
};

/**
 * Deletes a SacredTaxonomy item.
 */
const deleteTaxonomyItem = async (id) => {
  const item = await SacredTaxonomy.findById(id);
  if (!item) {
    throw new ApiError(404, 'Taxonomy item not found.');
  }
  await item.deleteOne();
};

module.exports = {
  getPlatformStats,
  listUsers,
  updateUserByAdmin,
  listAllTemples,
  createTempleByAdmin,
  updateTempleByAdmin,
  deleteOrDeactivateTemple,
  verifyTemple,
  findPotentialDuplicates,
  listTaxonomy,
  createTaxonomyItem,
  updateTaxonomyItem,
  deleteTaxonomyItem,
  importTempleDataset,
  discoverAndImportFromOpenStreetMap,
};
