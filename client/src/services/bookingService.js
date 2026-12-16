import api from './api';

export const fetchAvailablePaymentMethods = async () => {
  const { data } = await api.get('/bookings/payment-methods');
  return data.data;
};

export const createDarshanBooking = async (payload) => {
  const { data } = await api.post('/bookings', payload);
  return data.data;
};

export const verifyBookingPayment = async (bookingId, payload) => {
  const { data } = await api.post(`/bookings/${bookingId}/payment/verify`, payload);
  return data.data;
};

export const markBookingPaymentFailed = async (bookingId, payload) => {
  const { data } = await api.post(`/bookings/${bookingId}/payment/fail`, payload);
  return data.data.booking;
};

export const retryBookingPayment = async (bookingId, payload = {}) => {
  const { data } = await api.post(`/bookings/${bookingId}/payment/retry`, payload);
  return data.data;
};

export const fetchMyBookings = async (params = {}) => {
  const { data } = await api.get('/bookings/my', { params });
  return data.data;
};

export const fetchBookingById = async (bookingId) => {
  const { data } = await api.get(`/bookings/${bookingId}`);
  return data.data.booking;
};

export const cancelDarshanBooking = async (bookingId) => {
  const { data } = await api.patch(`/bookings/${bookingId}/cancel`);
  return data.data.booking;
};

export const verifyBookingPass = async (payload) => {
  const { data } = await api.post('/bookings/verify', payload);
  return data.data;
};
