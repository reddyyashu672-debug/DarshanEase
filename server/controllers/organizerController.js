const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const organizerService = require('../services/organizerService');

const getMyTemples = asyncHandler(async (req, res) => {
  const temples = await organizerService.getMyTemples(req.user._id);
  return sendSuccess(res, 200, 'Organizer temples fetched successfully', {
    temples,
  });
});

const createTemple = asyncHandler(async (req, res) => {
  const temple = await organizerService.createOrganizerTemple(
    req.user._id,
    req.body,
    req.files
  );
  return sendSuccess(
    res,
    201,
    'Temple submitted successfully and awaiting administrator verification',
    { temple }
  );
});

const updateTemple = asyncHandler(async (req, res) => {
  const temple = await organizerService.updateOrganizerTemple(
    req.params.id,
    req.user,
    req.body,
    req.files
  );
  return sendSuccess(res, 200, 'Temple updated successfully', { temple });
});

const getTempleServices = asyncHandler(async (req, res) => {
  const services = await organizerService.getTempleServicesForOrganizer(
    req.params.id,
    req.user
  );
  return sendSuccess(res, 200, 'Darshan services fetched successfully', {
    services,
  });
});

const createService = asyncHandler(async (req, res) => {
  const service = await organizerService.createDarshanService(
    req.params.id,
    req.user,
    req.body
  );
  return sendSuccess(res, 201, 'Darshan service created successfully', {
    service,
  });
});

const updateService = asyncHandler(async (req, res) => {
  const service = await organizerService.updateDarshanService(
    req.params.serviceId,
    req.user,
    req.body
  );
  return sendSuccess(res, 200, 'Darshan service updated successfully', {
    service,
  });
});

const deleteService = asyncHandler(async (req, res) => {
  await organizerService.deleteDarshanService(req.params.serviceId, req.user);
  return sendSuccess(res, 200, 'Darshan service deleted successfully');
});

const getBookings = asyncHandler(async (req, res) => {
  const result = await organizerService.getOrganizerBookings(req.user._id, {
    templeId: req.query.templeId,
    status: req.query.status,
  });
  return sendSuccess(res, 200, 'Organizer bookings fetched successfully', result);
});

const updateBookingStatus = asyncHandler(async (req, res) => {
  const booking = await organizerService.updateOrganizerBookingStatus(
    req.params.id,
    req.user,
    req.body.status
  );
  return sendSuccess(res, 200, 'Booking status updated successfully', {
    booking,
  });
});

module.exports = {
  getMyTemples,
  createTemple,
  updateTemple,
  getTempleServices,
  createService,
  updateService,
  deleteService,
  getBookings,
  updateBookingStatus,
};
