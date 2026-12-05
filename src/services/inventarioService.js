import api from './api';

export const inventarioService = {
  async listar(filtros = {}) {
    const { data } = await api.get('/existencias', { params: filtros });
    return data;
  },

  async listarPorProducto(productoId) {
    const { data } = await api.get(`/existencias/producto/${productoId}`);
    return data;
  },

  async crearVariante(variante) {
    const { data } = await api.post('/existencias', variante);
    return data;
  },

  async ajustarStock(id, tipo, cantidad, motivo = '') {
    const { data } = await api.patch(`/existencias/${id}/stock`, {
      tipo,
      cantidad: Number(cantidad),
      motivo,
    });
    return data;
  },

  async obtenerAlertas() {
    const { data } = await api.get('/existencias/alertas');
    return data;
  },

  async listarMovimientos(inventarioId = null) {
    const params = inventarioId ? { inventarioId } : {};
    const { data } = await api.get('/existencias/movimientos', { params });
    return data;
  },
};