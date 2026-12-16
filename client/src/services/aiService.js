import api from './api';

export const fetchAiStatus = async () => {
  const { data } = await api.get('/ai/status');
  return data.data;
};

export const sendAiChatMessage = async (payload) => {
  const { data } = await api.post('/ai/chat', payload);
  return data.data;
};
