import api from './api';

export const fetchAdminStats = async () => {
  const { data } = await api.get('/admin/stats');
  return data.data.stats;
};

export const fetchAdminUsers = async (params = {}) => {
  const { data } = await api.get('/admin/users', { params });
  return data.data.users;
};

export const updateAdminUser = async (userId, payload) => {
  const { data } = await api.put(`/admin/users/${userId}`, payload);
  return data.data.user;
};

export const fetchAdminTemples = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const { data } = await api.get('/admin/temples', { params: cleanParams });
  return data.data;
};

export const createAdminTemple = async (formData) => {
  const { data } = await api.post('/admin/temples', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data.temple;
};

export const updateAdminTemple = async (templeId, formData) => {
  const { data } = await api.put(`/admin/temples/${templeId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data.temple;
};

export const verifyAdminTemple = async (templeId, payload) => {
  const { data } = await api.patch(`/admin/temples/${templeId}/verify`, payload);
  return data.data.temple;
};

export const deleteAdminTemple = async (templeId, hard = false) => {
  const { data } = await api.delete(`/admin/temples/${templeId}`, {
    params: hard ? { hard: 'true' } : {},
  });
  return data;
};

export const fetchDuplicateTemples = async () => {
  const { data } = await api.get('/admin/temples/duplicates');
  return data.data.duplicateGroups;
};

export const importTemplesFromJson = async (payload) => {
  const { data } = await api.post('/admin/temples/import/json', payload);
  return data.data;
};

export const importTemplesFromOsm = async (payload) => {
  const { data } = await api.post('/admin/temples/import/osm', payload);
  return data.data;
};

export const fetchAdminTaxonomy = async (kind = '') => {
  const { data } = await api.get('/admin/taxonomy', {
    params: kind ? { kind } : {},
  });
  return data.data.items;
};

export const createAdminTaxonomy = async (payload) => {
  const { data } = await api.post('/admin/taxonomy', payload);
  return data.data.item;
};

export const deleteAdminTaxonomy = async (id) => {
  const { data } = await api.delete(`/admin/taxonomy/${id}`);
  return data;
};
