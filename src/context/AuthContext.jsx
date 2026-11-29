import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';
import {
  obtenerSesionGuardada,
  guardarSesion,
  limpiarSesion,
} from '../services/api';

const AuthContext = createContext(null);

export function decodificarPayloadJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const partes = token.split('.');
  if (partes.length !== 3) return null;

  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export function tokenEstaExpirado(token, margenSegundos = 10) {
  const payload = decodificarPayloadJwt(token);
  if (!payload || typeof payload.exp !== 'number') return true;
  const ahoraSegundos = Math.floor(Date.now() / 1000);
  return payload.exp <= ahoraSegundos + margenSegundos;
}

export const AuthProvider = ({ children }) => {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [avisoPermiso, setAvisoPermiso] = useState('');

  const cerrarSesionLocal = useCallback(() => {
    limpiarSesion();
    setUsuario(null);
  }, []);

  // Al iniciar o recargar la página, valida la expiración del JWT y renueva si es necesario
  useEffect(() => {
    let montado = true;

    const inicializarSesion = async () => {
      const sesion = obtenerSesionGuardada();

      if (!sesion?.token || !sesion?.usuario) {
        if (montado) setCargando(false);
        return;
      }

      if (!tokenEstaExpirado(sesion.token)) {
        if (montado) {
          setUsuario(sesion.usuario);
          setCargando(false);
        }
        return;
      }

      // Access token vencido: intentar renovar con refreshToken si aún es válido
      if (sesion.refreshToken && !tokenEstaExpirado(sesion.refreshToken, 0)) {
        try {
          const data = await authService.refresh(sesion.refreshToken);
          const nuevaSesion = guardarSesion(data);
          if (montado) {
            setUsuario(nuevaSesion.usuario);
          }
        } catch {
          limpiarSesion();
          if (montado) setUsuario(null);
        }
      } else {
        limpiarSesion();
        if (montado) setUsuario(null);
      }

      if (montado) setCargando(false);
    };

    inicializarSesion();

    return () => {
      montado = false;
    };
  }, []);

  // Sincronización con los interceptores de Axios
  useEffect(() => {
    const onRefreshed = (event) => {
      if (event.detail?.usuario) {
        setUsuario(event.detail.usuario);
      }
    };

    const onLogout = () => {
      cerrarSesionLocal();
    };

    const onForbidden = (event) => {
      setAvisoPermiso(event.detail || 'No tienes permisos suficientes para esta acción.');
    };

    window.addEventListener('auth:refreshed', onRefreshed);
    window.addEventListener('auth:logout', onLogout);
    window.addEventListener('auth:forbidden', onForbidden);

    return () => {
      window.removeEventListener('auth:refreshed', onRefreshed);
      window.removeEventListener('auth:logout', onLogout);
      window.removeEventListener('auth:forbidden', onForbidden);
    };
  }, [cerrarSesionLocal]);

  const login = async (correo, password) => {
    const data = await authService.login(correo, password);
    const sesion = guardarSesion(data);
    setUsuario(sesion.usuario);
    setAvisoPermiso('');
    return sesion.usuario;
  };

  const registro = async (nombre, correo, password) => {
    const data = await authService.registro(nombre, correo, password);
    const sesion = guardarSesion(data);
    setUsuario(sesion.usuario);
    setAvisoPermiso('');
    return sesion.usuario;
  };

  const logout = () => {
    cerrarSesionLocal();
    setAvisoPermiso('');
  };

  const rol = usuario?.rol || null;
  const estaAutenticado = Boolean(usuario);

  const tieneRol = useCallback(
    (...rolesPermitidos) => {
      if (!usuario?.rol) return false;
      return rolesPermitidos.includes(usuario.rol);
    },
    [usuario]
  );

  return (
    <AuthContext.Provider
      value={{
        usuario,
        rol,
        estaAutenticado,
        cargando,
        avisoPermiso,
        limpiarAvisoPermiso: () => setAvisoPermiso(''),
        login,
        registro,
        logout,
        tieneRol,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);