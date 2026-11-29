import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const RutaProtegida = ({ roles = [], children }) => {
  const { estaAutenticado, cargando, rol, tieneRol } = useAuth();
  const location = useLocation();

  if (cargando) {
    return (
      <div className="container my-5 text-center py-5">
        <div className="spinner-border text-dark" role="status">
          <span className="visually-hidden">Verificando sesión...</span>
        </div>
        <p className="text-muted mt-2">Verificando credenciales...</p>
      </div>
    );
  }

  if (!estaAutenticado) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles.length > 0 && !tieneRol(...roles)) {
    const rutaRetorno = rol === 'VENDEDOR' ? '/productos' : '/';
    return (
      <main className="container my-5">
        <div className="card border-danger shadow-sm p-5 text-center mx-auto" style={{ maxWidth: '540px' }}>
          <div className="display-4 text-danger fw-bold mb-2">403</div>
          <h3 className="fw-bold mb-3">Acceso denegado</h3>
          <p className="text-muted mb-4">
            Tu rol actual (<strong>{rol}</strong>) no tiene permisos para acceder a esta sección.
          </p>
          <div>
            <Link to={rutaRetorno} className="btn btn-dark fw-bold px-4">
              Volver a una sección autorizada
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return children;
};