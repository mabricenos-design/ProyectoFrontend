import api from './api';

export const usuarioService = {
  async obtenerPerfil() {
    const { data } = await api.get('/usuarios/me');
    return data;
  },

  async listar() {
    const { data } = await api.get('/usuarios');
    return data;
  },

  async buscarPorId(id) {
    const { data } = await api.get(`/usuarios/${id}`);
    return data;
  },

  async crear(usuario) {
    const { data } = await api.post('/usuarios', usuario);
    return data;
  },

  async actualizar(id, usuario) {
    const { data } = await api.put(`/usuarios/${id}`, usuario);
    return data;
  },

  async cambiarActivo(id, activo) {
    const { data } = await api.patch(`/usuarios/${id}/activo`, { activo });
    return data;
  },

  async eliminar(id) {
    await api.delete(`/usuarios/${id}`);
  },
};