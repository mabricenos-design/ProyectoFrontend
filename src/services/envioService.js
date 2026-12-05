import api from './api';

export const ESTADOS_ENVIO = {
  PENDIENTE: 'PENDIENTE',
  EN_PREPARACION: 'EN_PREPARACION',
  DESPACHADO: 'DESPACHADO',
  EN_TRANSITO: 'EN_TRANSITO',
  ENTREGADO: 'ENTREGADO',
};

export const ETIQUETAS_ESTADO_ENVIO = {
  PENDIENTE: 'Pendiente de preparación',
  EN_PREPARACION: 'En preparación',
  DESPACHADO: 'Despachado',
  EN_TRANSITO: 'En tránsito',
  ENTREGADO: 'Entregado',
};

export const envioService = {
  async cotizar({ region, comuna, tipoDespacho = 'ESTANDAR' }) {
    const { data } = await api.post('/envios/cotizar', {
      region,
      comuna,
      tipoDespacho,
    });
    return data;
  },

  async crear({ boletaId, direccion, comuna, region, tipoDespacho = 'ESTANDAR' }) {
    const { data } = await api.post('/envios', {
      boletaId,
      direccion,
      comuna,
      region,
      tipoDespacho,
    });
    return data;
  },

  async listarTodos() {
    const { data } = await api.get('/envios');
    return data;
  },

  async listarMisEnvios() {
    const { data } = await api.get('/envios/mis-envios');
    return data;
  },

  async buscarPorCodigo(codigo) {
    const { data } = await api.get(`/envios/seguimiento/${encodeURIComponent(codigo)}`);
    return data;
  },

  async buscarPorBoleta(boletaId) {
    const { data } = await api.get(`/envios/boleta/${boletaId}`);
    return data;
  },

  async actualizarEstado(id, estado) {
    const { data } = await api.patch(`/envios/${id}/estado`, { estado });
    return data;
  },
};