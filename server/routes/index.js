const express = require('express');
const healthRoutes = require('./healthRoutes');
const authRoutes = require('./authRoutes');
const templeRoutes = require('./templeRoutes');
const bookingRoutes = require('./bookingRoutes');
const organizerRoutes = require('./organizerRoutes');
const adminRoutes = require('./adminRoutes');
const aiRoutes = require('./aiRoutes');

const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/temples', templeRoutes);
router.use('/bookings', bookingRoutes);
router.use('/organizer', organizerRoutes);
router.use('/admin', adminRoutes);
router.use('/ai', aiRoutes);

module.exports = router;
