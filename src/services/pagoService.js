import api from './api';

export const pagoService = {
  async buscarPorBoleta(boletaId) {
    const { data } = await api.get(`/pagos/boleta/${boletaId}`);
    return data;
  },

  async listarMisPagos() {
    const { data } = await api.get('/pagos/mis-pagos');
    return data;
  },

  async listarTodos(filtros = {}) {
    const { data } = await api.get('/pagos', { params: filtros });
    return data;
  },

  async obtenerResumen() {
    const { data } = await api.get('/pagos/resumen');
    return data;
  },

  async reembolsarPorBoleta(boletaId, motivo = '') {
    const { data } = await api.post(`/pagos/boleta/${boletaId}/reembolsar`, { motivo });
    return data;
  },

  async listarTarjetas() {
    const { data } = await api.get('/pagos/tarjetas');
    return data;
  },

  async guardarTarjeta(tarjeta) {
    const { data } = await api.post('/pagos/tarjetas', tarjeta);
    return data;
  },

  async eliminarTarjeta(id) {
    await api.delete(`/pagos/tarjetas/${id}`);
  },
};