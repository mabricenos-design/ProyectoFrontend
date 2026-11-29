import api from './api';

export const categoriaService = {
  async listar() {
    const { data } = await api.get('/categorias');
    return data;
  },

  async buscarPorId(id) {
    const { data } = await api.get(`/categorias/${id}`);
    return data;
  },

  async crear(nombre) {
    const { data } = await api.post('/categorias', { nombre });
    return data;
  },

  async actualizar(id, nombre) {
    const { data } = await api.put(`/categorias/${id}`, { nombre });
    return data;
  },

  async eliminar(id) {
    await api.delete(`/categorias/${id}`);
  },
};