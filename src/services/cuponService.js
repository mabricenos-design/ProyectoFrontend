import api from './api';
export const cuponService = {
  async listarTodos() { const { data } = await api.get('/cupones'); return data; },
  async listarVigentes() { const { data } = await api.get('/cupones/vigentes'); return data; },
  async crear(cupon) { const { data } = await api.post('/cupones', cupon); return data; },
  async cambiarActivo(id, activo) { const { data } = await api.patch(`/cupones/${id}/activo`, { activo }); return data; },
  async eliminar(id) { await api.delete(`/cupones/${id}`); },
  async validar(codigo, subtotal) { const { data } = await api.post('/cupones/validar', { codigo, subtotal }); return data; },
  async canjear(codigo, subtotal) { const { data } = await api.post('/cupones/canjear', { codigo, subtotal }); return data; },
};