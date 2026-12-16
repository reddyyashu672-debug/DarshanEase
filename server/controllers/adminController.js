const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const adminService = require('../services/adminService');

const getStats = asyncHandler(async (_req, res) => {
  const stats = await adminService.getPlatformStats();
  return sendSuccess(res, 200, 'Platform statistics fetched successfully', {
    stats,
  });
});

const getUsers = asyncHandler(async (req, res) => {
  const users = await adminService.listUsers({
    role: req.query.role,
    search: req.query.search,
  });
  return sendSuccess(res, 200, 'Users fetched successfully', { users });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserByAdmin(req.params.id, req.body);
  return sendSuccess(res, 200, 'User updated successfully', { user });
});

const getTemples = asyncHandler(async (req, res) => {
  const result = await adminService.listAllTemples(req.query);
  return sendSuccess(res, 200, 'Admin sacred places fetched successfully', result);
});

const createTemple = asyncHandler(async (req, res) => {
  const temple = await adminService.createTempleByAdmin(
    req.user._id,
    req.body,
    req.files
  );
  return sendSuccess(res, 201, 'Sacred place created successfully', { temple });
});

const updateTemple = asyncHandler(async (req, res) => {
  const temple = await adminService.updateTempleByAdmin(
    req.params.id,
    req.user._id,
    req.body,
    req.files
  );
  return sendSuccess(res, 200, 'Sacred place updated successfully', { temple });
});

const deleteTemple = asyncHandler(async (req, res) => {
  const hard = req.query.hard === 'true';
  const result = await adminService.deleteOrDeactivateTemple(req.params.id, {
    hard,
  });
  return sendSuccess(
    res,
    200,
    hard ? 'Sacred place permanently deleted' : 'Sacred place deactivated successfully',
    result
  );
});

const verifyTemple = asyncHandler(async (req, res) => {
  const temple = await adminService.verifyTemple(
    req.params.id,
    req.user._id,
    req.body
  );
  return sendSuccess(res, 200, `Sacred place marked as ${temple.verificationStatus}`, {
    temple,
  });
});

const getDuplicates = asyncHandler(async (_req, res) => {
  const duplicateGroups = await adminService.findPotentialDuplicates();
  return sendSuccess(res, 200, 'Duplicate check completed', {
    duplicateGroups,
  });
});

const getTaxonomy = asyncHandler(async (req, res) => {
  const items = await adminService.listTaxonomy(req.query.kind);
  return sendSuccess(res, 200, 'Taxonomy fetched successfully', { items });
});

const createTaxonomy = asyncHandler(async (req, res) => {
  const item = await adminService.createTaxonomyItem(req.body);
  return sendSuccess(res, 201, 'Taxonomy entry created successfully', { item });
});

const updateTaxonomy = asyncHandler(async (req, res) => {
  const item = await adminService.updateTaxonomyItem(req.params.id, req.body);
  return sendSuccess(res, 200, 'Taxonomy entry updated successfully', { item });
});

const deleteTaxonomy = asyncHandler(async (req, res) => {
  await adminService.deleteTaxonomyItem(req.params.id);
  return sendSuccess(res, 200, 'Taxonomy entry deleted successfully');
});

const importJsonDataset = asyncHandler(async (req, res) => {
  const { temples, sourceName, markVerified } = req.body;
  const summary = await adminService.importTempleDataset(temples, {
    sourceName: sourceName || 'Admin JSON Import',
    markVerified: Boolean(markVerified),
    adminUserId: req.user._id,
  });
  return sendSuccess(res, 201, 'Dataset import completed', summary);
});

const importFromOpenStreetMap = asyncHandler(async (req, res) => {
  const { country, city, religion, limit } = req.body;
  const summary = await adminService.discoverAndImportFromOpenStreetMap({
    country,
    city,
    religion,
    limit,
    adminUserId: req.user._id,
  });
  return sendSuccess(res, 201, 'OpenStreetMap discovery import completed', summary);
});

module.exports = {
  getStats,
  getUsers,
  updateUser,
  getTemples,
  createTemple,
  updateTemple,
  deleteTemple,
  verifyTemple,
  getDuplicates,
  getTaxonomy,
  createTaxonomy,
  updateTaxonomy,
  deleteTaxonomy,
  importJsonDataset,
  importFromOpenStreetMap,
};
