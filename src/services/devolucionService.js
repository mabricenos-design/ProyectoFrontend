import api from './api';

export const TIPOS_DEVOLUCION = {
  REEMBOLSO_TOTAL: 'REEMBOLSO_TOTAL',
  REEMBOLSO_PARCIAL: 'REEMBOLSO_PARCIAL',
  CAMBIO_PRODUCTO: 'CAMBIO_PRODUCTO',
};

export const MOTIVOS_DEVOLUCION = [
  { value: 'TALLA_INCORRECTA', label: 'Talla incorrecta' },
  { value: 'PRODUCTO_DEFECTUOSO', label: 'Producto defectuoso' },
  { value: 'PRODUCTO_EQUIVOCADO', label: 'Producto equivocado' },
  { value: 'PRODUCTO_DANADO', label: 'Producto dañado' },
  { value: 'PRODUCTO_INCOMPLETO', label: 'Producto incompleto' },
  { value: 'NO_CUMPLE_EXPECTATIVAS', label: 'No cumple expectativas' },
  { value: 'ARREPENTIMIENTO_COMPRA', label: 'Arrepentimiento de compra' },
  { value: 'OTRO', label: 'Otro motivo' },
];

export const ESTADOS_DEVOLUCION = {
  SOLICITADA: 'SOLICITADA',
  EN_REVISION: 'EN_REVISION',
  APROBADA: 'APROBADA',
  RECHAZADA: 'RECHAZADA',
  PRODUCTO_RECIBIDO: 'PRODUCTO_RECIBIDO',
  EN_PROCESAMIENTO: 'EN_PROCESAMIENTO',
  FINALIZADA: 'FINALIZADA',
  CANCELADA: 'CANCELADA',
};

export const ETIQUETAS_ESTADO_DEVOLUCION = {
  SOLICITADA: 'En espera de aprobación',
  EN_REVISION: 'En revisión',
  APROBADA: 'Devolución aprobada',
  RECHAZADA: 'Devolución rechazada',
  PRODUCTO_RECIBIDO: 'Producto recibido',
  EN_PROCESAMIENTO: 'Procesando reembolso',
  FINALIZADA: 'Devolución finalizada',
  CANCELADA: 'Solicitud cancelada',
};

export const devolucionService = {
  async crear({ pedidoId, tipoDevolucion = 'REEMBOLSO_TOTAL', motivo, descripcion = '', detalles }) {
    const payload = {
      pedidoId: Number(pedidoId),
      tipoDevolucion,
      motivo,
      descripcion: descripcion.trim() || null,
      detalles: detalles.map((item) => ({
        detallePedidoId: Number(item.detallePedidoId),
        cantidad: Number(item.cantidad),
        tallaSolicitada: item.tallaSolicitada || null,
      })),
    };
    const { data } = await api.post('/devoluciones', payload);
    return data;
  },

  async listarMisDevoluciones(estado = null, pagina = 0, tamano = 50) {
    const params = { pagina, tamano };
    if (estado) params.estado = estado;
    const { data } = await api.get('/devoluciones/mis-devoluciones', { params });
    return data;
  },

  async listarTodas(estado = null, pagina = 0, tamano = 50) {
    const params = { pagina, tamano };
    if (estado) params.estado = estado;
    const { data } = await api.get('/devoluciones', { params });
    return data;
  },

  async obtenerPorId(id) {
    const { data } = await api.get(`/devoluciones/${id}`);
    return data;
  },

  async revisar(id, estado, observaciones = '') {
    const payload = {
      estado,
      observaciones: observaciones.trim() || null,
    };
    const { data } = await api.patch(`/devoluciones/${id}/revision`, payload);
    return data;
  },

  async aprobarSolicitud(devolucion, observaciones = 'Solicitud aprobada por administrador') {
    if (devolucion.estado === ESTADOS_DEVOLUCION.SOLICITADA) {
      await this.revisar(devolucion.id, ESTADOS_DEVOLUCION.EN_REVISION, 'Revisión iniciada');
    }
    return this.revisar(devolucion.id, ESTADOS_DEVOLUCION.APROBADA, observaciones);
  },

  async rechazarSolicitud(devolucion, motivoRechazo) {
    const observacionValida = (motivoRechazo || '').trim() || 'Solicitud rechazada por el administrador';
    if (devolucion.estado === ESTADOS_DEVOLUCION.SOLICITADA) {
      await this.revisar(devolucion.id, ESTADOS_DEVOLUCION.EN_REVISION, 'Revisión iniciada');
    }
    return this.revisar(devolucion.id, ESTADOS_DEVOLUCION.RECHAZADA, observacionValida);
  },

  async reincorporarDetalle(devolucionId, detalleId) {
    const { data } = await api.post(`/devoluciones/${devolucionId}/detalles/${detalleId}/reposicion`);
    return data;
  },

  async finalizar(devolucionId) {
    const { data } = await api.post(`/devoluciones/${devolucionId}/finalizar`);
    return data;
  },

  async cancelar(id, motivo) {
    const { data } = await api.patch(`/devoluciones/${id}/cancelacion`, { motivo });
    return data;
  },
};