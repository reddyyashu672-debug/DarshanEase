const express = require('express');
const {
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
} = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { uploadAndPersistTempleImages } = require('../middleware/uploadMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
  verifyTempleValidator,
  osmImportValidator,
  taxonomyValidator,
} = require('../middleware/validators/templeValidator');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/stats', getStats);
router.get('/users', getUsers);
router.put('/users/:id', updateUser);

router.get('/taxonomy', getTaxonomy);
router.post('/taxonomy', taxonomyValidator, validateRequest, createTaxonomy);
router.put('/taxonomy/:id', updateTaxonomy);
router.delete('/taxonomy/:id', deleteTaxonomy);

router.get('/temples', getTemples);
router.get('/temples/duplicates', getDuplicates);
router.post('/temples', ...uploadAndPersistTempleImages('images', 6), createTemple);
router.put('/temples/:id', ...uploadAndPersistTempleImages('images', 6), updateTemple);
router.delete('/temples/:id', deleteTemple);
router.patch(
  '/temples/:id/verify',
  verifyTempleValidator,
  validateRequest,
  verifyTemple
);

router.post('/temples/import/json', importJsonDataset);
router.post(
  '/temples/import/osm',
  osmImportValidator,
  validateRequest,
  importFromOpenStreetMap
);

module.exports = router;
