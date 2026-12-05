import api from './api';

export const boletaService = {
  async crear(items, datosPago = {}) {
    const payload = {
      items: items.map((item) => ({
        productoId: item.productoId,
        talla: item.talla,
        color: item.color || 'UNICO',
        cantidad: item.cantidad,
      })),
      metodoPago: datosPago.metodoPago || 'WEBPAY',
      ultimosDigitos: datosPago.ultimosDigitos || null,
      cvv: datosPago.cvv || null,
      forzarRechazo: Boolean(datosPago.forzarRechazo),
    };
    const { data } = await api.post('/ventas', payload);
    return data;
  },

  async listarMisBoletas() {
    const { data } = await api.get('/ventas/mis-boletas');
    return data;
  },

  async listarTodas() {
    const { data } = await api.get('/ventas');
    return data;
  },

  async buscarPorId(id) {
    const { data } = await api.get(`/ventas/${id}`);
    return data;
  },

  async cambiarEstado(id, estado) {
    const { data } = await api.patch(`/ventas/${id}/estado`, { estado });
    return data;
  },

  async devolver(id) {
    const { data } = await api.post(`/ventas/${id}/devolver`);
    return data;
  },

  async eliminar(id) {
    await api.delete(`/ventas/${id}`);
  },
};