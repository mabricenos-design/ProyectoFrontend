import axios from 'axios';
const API_URL = 'http://localhost:8080/gw/soporte';
const getHeaders = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};
export const soporteService = {
  listarTodos: async () => (await axios.get(API_URL, { headers: getHeaders() })).data || [],
  listarMisTickets: async (email) => (await axios.get(`${API_URL}/mis-tickets`, { params: { email }, headers: getHeaders() })).data || [],
  crear: async (ticket) => (await axios.post(API_URL, ticket, { headers: getHeaders() })).data,
  responder: async (id, respuestaAdmin, estado = 'RESUELTO') => (await axios.put(`${API_URL}/${id}/responder`, { respuestaAdmin, estado }, { headers: getHeaders() })).data,
  cerrar: async (id) => (await axios.put(`${API_URL}/${id}/cerrar`, {}, { headers: getHeaders() })).data,
  eliminar: async (id) => (await axios.delete(`${API_URL}/${id}`, { headers: getHeaders() })).data,
};