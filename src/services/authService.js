import api from './api';

export const authService = {
  async login(correo, password) {
    const { data } = await api.post('/auth/login', { correo, password });
    return data;
  },

  async registro(nombre, correo, password) {
    const { data } = await api.post('/auth/registro', { nombre, correo, password });
    return data;
  },

  async refresh(refreshToken) {
    const { data } = await api.post('/auth/refresh', { refreshToken });
    return data;
  },
};