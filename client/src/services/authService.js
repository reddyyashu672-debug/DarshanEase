import api from './api';

export const registerUser = async (payload) => {
  const { data } = await api.post('/auth/register', payload);
  return data.data;
};

export const loginUser = async (payload) => {
  const { data } = await api.post('/auth/login', payload);
  return data.data;
};

export const fetchMyProfile = async () => {
  const { data } = await api.get('/auth/me');
  return data.data.user;
};

export const updateMyProfile = async (payload) => {
  const { data } = await api.put('/auth/me', payload);
  return data.data.user;
};

export const changeMyPassword = async (payload) => {
  const { data } = await api.put('/auth/change-password', payload);
  return data;
};
