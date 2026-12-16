const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const templeService = require('../services/templeService');

/**
 * @desc    List verified sacred places worldwide with search, filters, sorting, and pagination
 * @route   GET /api/temples
 * @access  Public
 */
const getTemples = asyncHandler(async (req, res) => {
  const {
    search,
    country,
    state,
    city,
    religion,
    tradition,
    category,
    darshanType,
    bookableOnly,
    featured,
    sort,
    page,
    limit,
  } = req.query;

  const result = await templeService.listTemples({
    search,
    country,
    state,
    city,
    religion,
    tradition,
    category,
    darshanType,
    bookableOnly,
    featured,
    sort,
    page,
    limit,
  });

  return sendSuccess(res, 200, 'Sacred places fetched successfully', result);
});

/**
 * @desc    Find nearby verified sacred places using latitude & longitude
 * @route   GET /api/temples/nearby
 * @access  Public
 */
const getNearbyTemples = asyncHandler(async (req, res) => {
  const { lat, lng, radiusKm, religion, category, limit } = req.query;
  const places = await templeService.getNearbySacredPlaces({
    lat,
    lng,
    radiusKm,
    religion,
    category,
    limit,
  });
  return sendSuccess(res, 200, 'Nearby sacred places fetched successfully', {
    places,
  });
});

/**
 * @desc    Get popular countries/destinations from verified sacred places
 * @route   GET /api/temples/destinations
 * @access  Public
 */
const getDestinations = asyncHandler(async (_req, res) => {
  const destinations = await templeService.getPopularDestinations();
  return sendSuccess(res, 200, 'Popular destinations fetched successfully', {
    destinations,
  });
});

/**
 * @desc    Get geo-located sacred places for map discovery
 * @route   GET /api/temples/map
 * @access  Public
 */
const getMapTemples = asyncHandler(async (req, res) => {
  const { search, country, religion, category, bookableOnly } = req.query;
  const temples = await templeService.getMapTemples({
    search,
    country,
    religion,
    category,
    bookableOnly,
  });
  return sendSuccess(res, 200, 'Map locations fetched successfully', { temples });
});

/**
 * @desc    Get active religions and sacred place categories
 * @route   GET /api/temples/taxonomy
 * @access  Public
 */
const getTaxonomy = asyncHandler(async (_req, res) => {
  const taxonomy = await templeService.getSacredTaxonomy();
  return sendSuccess(res, 200, 'Sacred taxonomy fetched successfully', taxonomy);
});

/**
 * @desc    Submit a sacred place for administrator review
 * @route   POST /api/temples/submit
 * @access  Private (Authenticated users)
 */
const submitSacredPlace = asyncHandler(async (req, res) => {
  const place = await templeService.submitSacredPlace(
    req.user._id,
    req.body,
    req.files
  );
  return sendSuccess(
    res,
    201,
    'Sacred place submitted successfully and pending administrator verification',
    { temple: place }
  );
});

/**
 * @desc    Get single sacred place details and active darshan services
 * @route   GET /api/temples/:id
 * @access  Public
 */
const getTempleDetails = asyncHandler(async (req, res) => {
  const result = await templeService.getTempleById(req.params.id, req.user || null);
  return sendSuccess(res, 200, 'Sacred place details fetched successfully', result);
});

module.exports = {
  getTemples,
  getNearbyTemples,
  getDestinations,
  getMapTemples,
  getTaxonomy,
  submitSacredPlace,
  getTempleDetails,
};
