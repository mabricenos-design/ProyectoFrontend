import api from './api';

export const productoService = {
  async listar(categoriaId = null) {
    const params = categoriaId ? { categoriaId } : {};
    const { data } = await api.get('/productos', { params });
    return data;
  },

  async buscarPorId(id) {
    const { data } = await api.get(`/productos/${id}`);
    return data;
  },

  async crear(producto) {
    const { data } = await api.post('/productos', producto);
    return data;
  },

  async actualizar(id, producto) {
    const { data } = await api.put(`/productos/${id}`, producto);
    return data;
  },

  async eliminar(id) {
    await api.delete(`/productos/${id}`);
  },
};