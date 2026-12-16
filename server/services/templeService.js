const { Temple, DarshanService, SacredTaxonomy } = require('../models');
const ApiError = require('../utils/ApiError');
const { buildTempleFieldsFromRequest } = require('../utils/templePayload');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Recomputes cached darshan availability and Normal/VIP prices on a Temple document
 * from its active DarshanService records.
 */
const syncTempleDarshanPricing = async (templeId) => {
  const activeServices = await DarshanService.find({
    temple: templeId,
    isActive: true,
  }).lean();

  const normalPrices = activeServices
    .filter((s) => s.type === 'Normal')
    .map((s) => s.price);
  const vipPrices = activeServices
    .filter((s) => s.type === 'VIP')
    .map((s) => s.price);

  const normalDarshanPrice =
    normalPrices.length > 0 ? Math.min(...normalPrices) : null;
  const vipDarshanPrice = vipPrices.length > 0 ? Math.min(...vipPrices) : null;
  const darshanAvailability = activeServices.length > 0;

  await Temple.findByIdAndUpdate(templeId, {
    darshanAvailability,
    normalDarshanPrice,
    vipDarshanPrice,
  });

  return { darshanAvailability, normalDarshanPrice, vipDarshanPrice };
};

/**
 * Lists verified, active sacred places worldwide with multi-faith search, filters, sorting, and pagination.
 */
const listTemples = async ({
  search = '',
  country = '',
  state = '',
  city = '',
  religion = '',
  tradition = '',
  category = '',
  darshanType = '',
  bookableOnly = '',
  featured = '',
  sort = 'featured',
  page = 1,
  limit = 12,
}) => {
  const query = {
    isActive: true,
    verificationStatus: 'verified',
  };

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [
      { name: regex },
      { deity: regex },
      { religion: regex },
      { tradition: regex },
      { category: regex },
      { description: regex },
      { 'location.country': regex },
      { 'location.state': regex },
      { 'location.city': regex },
    ];
  }

  if (country && country.trim()) {
    query['location.country'] = new RegExp(`^${escapeRegex(country.trim())}$`, 'i');
  }
  if (state && state.trim()) {
    query['location.state'] = new RegExp(`^${escapeRegex(state.trim())}$`, 'i');
  }
  if (city && city.trim()) {
    query['location.city'] = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
  }
  if (religion && religion.trim()) {
    query.religion = new RegExp(`^${escapeRegex(religion.trim())}$`, 'i');
  }
  if (tradition && tradition.trim()) {
    query.tradition = new RegExp(`^${escapeRegex(tradition.trim())}$`, 'i');
  }
  if (category && category.trim()) {
    query.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }
  if (featured === 'true') {
    query.featured = true;
  }
  if (bookableOnly === 'true') {
    query.darshanAvailability = true;
  }

  if (darshanType && ['Normal', 'VIP', 'Special', 'Aarti'].includes(darshanType)) {
    const matchingTempleIds = await DarshanService.distinct('temple', {
      type: darshanType,
      isActive: true,
    });
    query._id = { $in: matchingTempleIds };
    query.darshanAvailability = true;
  }

  const sortMap = {
    featured: { featured: -1, darshanAvailability: -1, createdAt: -1 },
    newest: { createdAt: -1 },
    name_asc: { name: 1 },
    name_desc: { name: -1 },
    price_asc: { normalDarshanPrice: 1, name: 1 },
    price_desc: { normalDarshanPrice: -1, name: 1 },
  };
  const sortStage = sortMap[sort] || sortMap.featured;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));
  const skip = (pageNum - 1) * limitNum;

  const baseVerifiedFilter = { isActive: true, verificationStatus: 'verified' };
  const stateFilterScope = { ...baseVerifiedFilter };
  if (country && country.trim()) {
    stateFilterScope['location.country'] = new RegExp(
      `^${escapeRegex(country.trim())}$`,
      'i'
    );
  }
  const cityFilterScope = { ...stateFilterScope };
  if (state && state.trim()) {
    cityFilterScope['location.state'] = new RegExp(
      `^${escapeRegex(state.trim())}$`,
      'i'
    );
  }

  const [temples, total, countries, states, cities, religions, categories] =
    await Promise.all([
      Temple.find(query).sort(sortStage).skip(skip).limit(limitNum).lean(),
      Temple.countDocuments(query),
      Temple.distinct('location.country', baseVerifiedFilter),
      Temple.distinct('location.state', stateFilterScope),
      Temple.distinct('location.city', cityFilterScope),
      Temple.distinct('religion', baseVerifiedFilter),
      Temple.distinct('category', baseVerifiedFilter),
    ]);

  const templeIds = temples.map((t) => t._id);
  const services = await DarshanService.find({
    temple: { $in: templeIds },
    isActive: true,
  })
    .sort({ price: 1 })
    .lean();

  const servicesByTemple = new Map();
  for (const svc of services) {
    const key = svc.temple.toString();
    if (!servicesByTemple.has(key)) {
      servicesByTemple.set(key, []);
    }
    servicesByTemple.get(key).push(svc);
  }

  const enrichedTemples = temples.map((temple) => {
    const templeServices = servicesByTemple.get(temple._id.toString()) || [];
    const prices = templeServices.map((s) => s.price);
    const availableTypes = [...new Set(templeServices.map((s) => s.type))];

    return {
      ...temple,
      darshanSummary: {
        serviceCount: templeServices.length,
        availableTypes,
        startingPrice: prices.length > 0 ? Math.min(...prices) : temple.normalDarshanPrice,
      },
    };
  });

  return {
    temples: enrichedTemples,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
    filters: {
      countries: countries.filter(Boolean).sort(),
      states: states.filter(Boolean).sort(),
      cities: cities.filter(Boolean).sort(),
      religions: religions.filter(Boolean).sort(),
      categories: categories.filter(Boolean).sort(),
    },
  };
};

/**
 * Finds nearby verified sacred places using MongoDB 2dsphere $geoNear geospatial indexing.
 */
const getNearbySacredPlaces = async ({
  lat,
  lng,
  radiusKm = 100,
  religion = '',
  category = '',
  limit = 20,
}) => {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (
    Number.isNaN(latitude) ||
    Number.isNaN(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new ApiError(400, 'Valid latitude and longitude are required for nearby search.');
  }

  const maxDistanceMeters = Math.min(20000, Math.max(1, Number(radiusKm) || 100)) * 1000;
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));

  const query = {
    isActive: true,
    verificationStatus: 'verified',
  };
  if (religion && religion.trim()) {
    query.religion = new RegExp(`^${escapeRegex(religion.trim())}$`, 'i');
  }
  if (category && category.trim()) {
    query.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }

  const results = await Temple.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [longitude, latitude] },
        distanceField: 'distanceMeters',
        maxDistance: maxDistanceMeters,
        query,
        spherical: true,
      },
    },
    { $limit: safeLimit },
    {
      $project: {
        name: 1,
        religion: 1,
        tradition: 1,
        category: 1,
        deity: 1,
        location: 1,
        images: 1,
        darshanAvailability: 1,
        normalDarshanPrice: 1,
        vipDarshanPrice: 1,
        communityPrivacy: 1,
        distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] },
      },
    },
  ]);

  return results;
};

/**
 * Returns popular country destinations aggregated from verified sacred places.
 */
const getPopularDestinations = async () => {
  return Temple.aggregate([
    { $match: { isActive: true, verificationStatus: 'verified' } },
    {
      $group: {
        _id: '$location.country',
        templeCount: { $sum: 1 },
        bookableCount: {
          $sum: { $cond: [{ $eq: ['$darshanAvailability', true] }, 1, 0] },
        },
        religions: { $addToSet: '$religion' },
        sampleImage: { $first: { $arrayElemAt: ['$images', 0] } },
      },
    },
    { $sort: { templeCount: -1, _id: 1 } },
    {
      $project: {
        _id: 0,
        country: '$_id',
        templeCount: 1,
        bookableCount: 1,
        religions: 1,
        sampleImage: 1,
      },
    },
  ]);
};

/**
 * Returns geo-located verified sacred places for interactive map discovery.
 */
const getMapTemples = async ({
  search = '',
  country = '',
  religion = '',
  category = '',
  bookableOnly = '',
}) => {
  const query = {
    isActive: true,
    verificationStatus: 'verified',
    'location.latitude': { $ne: null },
    'location.longitude': { $ne: null },
  };

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [
      { name: regex },
      { deity: regex },
      { religion: regex },
      { tradition: regex },
      { category: regex },
      { 'location.city': regex },
      { 'location.country': regex },
    ];
  }
  if (country && country.trim()) {
    query['location.country'] = new RegExp(`^${escapeRegex(country.trim())}$`, 'i');
  }
  if (religion && religion.trim()) {
    query.religion = new RegExp(`^${escapeRegex(religion.trim())}$`, 'i');
  }
  if (category && category.trim()) {
    query.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }
  if (bookableOnly === 'true') {
    query.darshanAvailability = true;
  }

  return Temple.find(query)
    .select(
      'name deity religion tradition category location images darshanAvailability normalDarshanPrice vipDarshanPrice communityPrivacy'
    )
    .limit(500)
    .lean();
};

/**
 * Returns active managed religions and place categories from SacredTaxonomy.
 */
const getSacredTaxonomy = async () => {
  const [religions, categories] = await Promise.all([
    SacredTaxonomy.find({ kind: 'religion', isActive: true })
      .sort({ name: 1 })
      .lean(),
    SacredTaxonomy.find({ kind: 'category', isActive: true })
      .sort({ name: 1 })
      .lean(),
  ]);

  return { religions, categories };
};

/**
 * Allows an authenticated user to submit a sacred place for Admin review.
 */
const submitSacredPlace = async (userId, body, files) => {
  const fields = buildTempleFieldsFromRequest(body, files);
  if (!fields.name || !fields.location?.country) {
    throw new ApiError(400, 'Sacred place name and country are required.');
  }

  const place = await Temple.create({
    ...fields,
    submittedBy: userId,
    verificationStatus: 'pending',
    darshanAvailability: false,
    normalDarshanPrice: null,
    vipDarshanPrice: null,
    source: {
      name: 'User Submission',
      url: fields.officialWebsite || '',
    },
    isActive: true,
    featured: false,
  });

  return place;
};

/**
 * Retrieves full sacred place details and its active darshan services.
 */
const getTempleById = async (templeId, viewer = null) => {
  const temple = await Temple.findById(templeId)
    .populate('organizer', 'name organizationName')
    .populate('submittedBy', 'name')
    .lean();

  if (!temple) {
    throw new ApiError(404, 'Sacred place not found.');
  }

  const isAdmin = viewer?.role === 'admin';
  const isOwner =
    viewer &&
    ((temple.organizer &&
      temple.organizer._id?.toString() === viewer._id.toString()) ||
      (temple.submittedBy &&
        temple.submittedBy._id?.toString() === viewer._id.toString()));

  if ((!temple.isActive || temple.verificationStatus !== 'verified') && !isAdmin && !isOwner) {
    throw new ApiError(404, 'Sacred place not found.');
  }

  const darshanServices = await DarshanService.find({
    temple: temple._id,
    isActive: true,
  })
    .sort({ type: 1, price: 1 })
    .lean();

  return {
    temple,
    darshanServices,
  };
};

module.exports = {
  syncTempleDarshanPricing,
  listTemples,
  getNearbySacredPlaces,
  getPopularDestinations,
  getMapTemples,
  getSacredTaxonomy,
  submitSacredPlace,
  getTempleById,
};
