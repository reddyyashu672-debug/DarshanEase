const express = require('express');
const {
  getMyTemples,
  createTemple,
  updateTemple,
  getTempleServices,
  createService,
  updateService,
  deleteService,
  getBookings,
  updateBookingStatus,
} = require('../controllers/organizerController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { uploadAndPersistTempleImages } = require('../middleware/uploadMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
  darshanServiceValidator,
} = require('../middleware/validators/templeValidator');

const router = express.Router();

router.use(authenticate, authorizeRoles('organizer', 'admin'));

router.get('/temples', getMyTemples);
router.post('/temples', ...uploadAndPersistTempleImages('images', 6), createTemple);
router.put('/temples/:id', ...uploadAndPersistTempleImages('images', 6), updateTemple);

router.get('/temples/:id/services', getTempleServices);
router.post(
  '/temples/:id/services',
  darshanServiceValidator,
  validateRequest,
  createService
);
router.put('/services/:serviceId', updateService);
router.delete('/services/:serviceId', deleteService);

router.get('/bookings', getBookings);
router.patch('/bookings/:id/status', updateBookingStatus);

module.exports = router;
