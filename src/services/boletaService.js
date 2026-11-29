import api from './api';

export const boletaService = {
  async crear(items) {
    const payload = {
      items: items.map((item) => ({
        productoId: item.productoId,
        talla: item.talla,
        cantidad: item.cantidad,
      })),
    };
    const { data } = await api.post('/boletas', payload);
    return data;
  },

  async listarMisBoletas() {
    const { data } = await api.get('/boletas/mis-boletas');
    return data;
  },

  async listarTodas() {
    const { data } = await api.get('/boletas');
    return data;
  },

  async buscarPorId(id) {
    const { data } = await api.get(`/boletas/${id}`);
    return data;
  },

  async cambiarEstado(id, estado) {
    const { data } = await api.patch(`/boletas/${id}/estado`, { estado });
    return data;
  },

  async eliminar(id) {
    await api.delete(`/boletas/${id}`);
  },
};