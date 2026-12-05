import api from './api';

export const usuarioService = {
  async obtenerPerfil() {
    const { data } = await api.get('/cuentas/me');
    return data;
  },

  async listar() {
    const { data } = await api.get('/cuentas');
    return data;
  },

  async buscarPorId(id) {
    const { data } = await api.get(`/cuentas/${id}`);
    return data;
  },

  async crear(usuario) {
    const { data } = await api.post('/cuentas', usuario);
    return data;
  },

  async actualizar(id, usuario) {
    const { data } = await api.put(`/cuentas/${id}`, usuario);
    return data;
  },

  async cambiarActivo(id, activo) {
    const { data } = await api.patch(`/cuentas/${id}/activo`, { activo });
    return data;
  },

  async eliminar(id) {
    await api.delete(`/cuentas/${id}`);
  },
};