import api from './api';

export const fetchTemples = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const { data } = await api.get('/temples', { params: cleanParams });
  return data.data;
};

export const fetchPopularDestinations = async () => {
  const { data } = await api.get('/temples/destinations');
  return data.data.destinations;
};

export const fetchMapTemples = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const { data } = await api.get('/temples/map', { params: cleanParams });
  return data.data.temples;
};

export const fetchSacredTaxonomy = async () => {
  const { data } = await api.get('/temples/taxonomy');
  return data.data;
};

export const fetchNearbyPlaces = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const { data } = await api.get('/temples/nearby', { params: cleanParams });
  return data.data.places;
};

export const submitSacredPlace = async (formData) => {
  const { data } = await api.post('/temples/submit', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data.temple;
};

export const fetchTempleDetails = async (templeId) => {
  const { data } = await api.get(`/temples/${templeId}`);
  return data.data;
};
