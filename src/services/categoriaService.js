import api from './api';

export const categoriaService = {
  async listar() {
    const { data } = await api.get('/familias');
    return data;
  },

  async buscarPorId(id) {
    const { data } = await api.get(`/familias/${id}`);
    return data;
  },

  async crear(nombre) {
    const { data } = await api.post('/familias', { nombre });
    return data;
  },

  async actualizar(id, nombre) {
    const { data } = await api.put(`/familias/${id}`, { nombre });
    return data;
  },

  async eliminar(id) {
    await api.delete(`/familias/${id}`);
  },
};