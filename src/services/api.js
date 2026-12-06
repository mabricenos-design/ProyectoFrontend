import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/gw';
export const STORAGE_SESION_KEY = 'modaexpress_sesion';

export function obtenerSesionGuardada() {
  try {
    const raw = localStorage.getItem(STORAGE_SESION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem(STORAGE_SESION_KEY);
    return null;
  }
}

export function guardarSesion(datosAuth) {
  const sesion = {
    token: datosAuth.token,
    refreshToken: datosAuth.refreshToken,
    usuario: {
      id: datosAuth.id,
      nombre: datosAuth.nombre,
      correo: datosAuth.correo,
      rol: datosAuth.rol,
    },
  };
  localStorage.setItem(STORAGE_SESION_KEY, JSON.stringify(sesion));
  return sesion;
}

export function limpiarSesion() {
  localStorage.removeItem(STORAGE_SESION_KEY);
}

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Interceptor de request: adjunta Bearer token si existe
api.interceptors.request.use(
  (config) => {
    const url = config.url || '';
    const esRutaAuthPublica =
      url.includes('/seguridad/login') ||
      url.includes('/seguridad/registro') ||
      url.includes('/seguridad/refresh');

    if (!esRutaAuthPublica) {
      const sesion = obtenerSesionGuardada();
      if (sesion?.token) {
        config.headers.Authorization = `Bearer ${sesion.token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Control de cola para evitar múltiples llamadas simultáneas a /seguridad/refresh
let renovandoToken = false;
let colaPeticionesFallidas = [];

function procesarCola(error, nuevoToken = null) {
  colaPeticionesFallidas.forEach((promesa) => {
    if (error) {
      promesa.reject(error);
    } else {
      promesa.resolve(nuevoToken);
    }
  });
  colaPeticionesFallidas = [];
}

// Interceptor de response: maneja 401 (refresh único) y 403 (sin permiso)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (status === 403) {
      const metodo = (originalRequest?.method || 'get').toLowerCase();
      if (metodo !== 'get') {
        const mensaje =
          error.response?.data?.message ||
          'No tienes permisos suficientes para realizar esta acción.';
        window.dispatchEvent(new CustomEvent('auth:forbidden', { detail: mensaje }));
      }
      return Promise.reject(error);
    }

    const url = originalRequest?.url || '';
    const esRutaAuth =
      url.includes('/seguridad/login') ||
      url.includes('/seguridad/registro') ||
      url.includes('/seguridad/refresh');

    if (status === 401 && originalRequest && !originalRequest._retry && !esRutaAuth) {
      const sesionActual = obtenerSesionGuardada();

      if (!sesionActual?.refreshToken) {
        limpiarSesion();
        window.dispatchEvent(new Event('auth:logout'));
        return Promise.reject(error);
      }

      if (renovandoToken) {
        return new Promise((resolve, reject) => {
          colaPeticionesFallidas.push({ resolve, reject });
        }).then((nuevoToken) => {
          originalRequest.headers.Authorization = `Bearer ${nuevoToken}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      renovandoToken = true;

      try {
        const { data } = await axios.post(
          `${API_URL}/seguridad/refresh`,
          { refreshToken: sesionActual.refreshToken },
          { headers: { 'Content-Type': 'application/json' } }
        );

        const nuevaSesion = guardarSesion(data);
        window.dispatchEvent(new CustomEvent('auth:refreshed', { detail: nuevaSesion }));
        procesarCola(null, data.token);

        originalRequest.headers.Authorization = `Bearer ${data.token}`;
        return api(originalRequest);
      } catch (refreshError) {
        procesarCola(refreshError, null);
        limpiarSesion();
        window.dispatchEvent(new Event('auth:logout'));
        return Promise.reject(refreshError);
      } finally {
        renovandoToken = false;
      }
    }

    return Promise.reject(error);
  }
);

export function extraerMensajeError(error, mensajePorDefecto = 'Ocurrió un error inesperado.') {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.message === 'Network Error') {
    return 'No se pudo conectar con el servidor. Verifica que el backend esté activo.';
  }
  return mensajePorDefecto;
}

export default api;