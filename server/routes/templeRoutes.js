const express = require('express');
const {
  getTemples,
  getNearbyTemples,
  getDestinations,
  getMapTemples,
  getTaxonomy,
  submitSacredPlace,
  getTempleDetails,
} = require('../controllers/templeController');
const { authenticate } = require('../middleware/authMiddleware');
const { uploadAndPersistTempleImages } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', getTemples);
router.get('/nearby', getNearbyTemples);
router.get('/destinations', getDestinations);
router.get('/map', getMapTemples);
router.get('/taxonomy', getTaxonomy);
router.post(
  '/submit',
  authenticate,
  ...uploadAndPersistTempleImages('images', 6),
  submitSacredPlace
);
router.get('/:id', getTempleDetails);

module.exports = router;
