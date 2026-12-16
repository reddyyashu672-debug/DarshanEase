import api from './api';

export const fetchOrganizerTemples = async () => {
  const { data } = await api.get('/organizer/temples');
  return data.data.temples;
};

export const createOrganizerTemple = async (formData) => {
  const { data } = await api.post('/organizer/temples', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data.temple;
};

export const updateOrganizerTemple = async (templeId, formData) => {
  const { data } = await api.put(`/organizer/temples/${templeId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data.temple;
};

export const createOrganizerService = async (templeId, payload) => {
  const { data } = await api.post(`/organizer/temples/${templeId}/services`, payload);
  return data.data.service;
};

export const updateOrganizerService = async (serviceId, payload) => {
  const { data } = await api.put(`/organizer/services/${serviceId}`, payload);
  return data.data.service;
};

export const deleteOrganizerService = async (serviceId) => {
  const { data } = await api.delete(`/organizer/services/${serviceId}`);
  return data;
};

export const fetchOrganizerBookings = async (params = {}) => {
  const { data } = await api.get('/organizer/bookings', { params });
  return data.data;
};

export const updateOrganizerBookingStatus = async (bookingId, status) => {
  const { data } = await api.patch(`/organizer/bookings/${bookingId}/status`, { status });
  return data.data.booking;
};
