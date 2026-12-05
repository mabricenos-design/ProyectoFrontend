import api from './api';

export const productoService = {
  async listar(categoriaId = null) {
    const params = categoriaId ? { categoriaId } : {};
    const { data } = await api.get('/catalogo', { params });
    return data;
  },

  async buscarPorId(id) {
    const { data } = await api.get(`/catalogo/${id}`);
    return data;
  },

  async crear(producto) {
    const { data } = await api.post('/catalogo', producto);
    return data;
  },

  async actualizar(id, producto) {
    const { data } = await api.put(`/catalogo/${id}`, producto);
    return data;
  },

  async eliminar(id) {
    await api.delete(`/catalogo/${id}`);
  },
};