import api from './api';

export const OPCIONES_CALCE = [
  { value: 'PEQUENO', label: 'Queda pequeña (pedir una talla más)' },
  { value: 'JUSTO', label: 'Calce perfecto / fiel a la talla' },
  { value: 'GRANDE', label: 'Queda holgada (pedir una talla menos)' },
];

export const resenaService = {
  async obtenerPorProducto(productoId) {
    const { data } = await api.get(`/resenas/producto/${encodeURIComponent(productoId)}`);
    return data;
  },

  async crear({ productoId, boletaId, calificacion, tallaComprada, calce, comentario }) {
    const { data } = await api.post('/resenas', {
      productoId,
      boletaId,
      calificacion,
      tallaComprada,
      calce,
      comentario,
    });
    return data;
  },

  async listarMisResenas() {
    const { data } = await api.get('/resenas/mis-resenas');
    return data;
  },

  async listarTodas() {
    const { data } = await api.get('/resenas');
    return data;
  },

  async cambiarVisibilidad(id, visible) {
    const { data } = await api.patch(`/resenas/${id}/visibilidad`, { visible });
    return data;
  },
};