import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extraerMensajeError } from '../services/api';

export const Login = () => {
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const rutaOrigen = location.state?.from?.pathname;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!correo.trim() || !password) {
      setError('Debes ingresar tu correo y contraseña.');
      return;
    }

    try {
      setCargando(true);
      const usuarioAutenticado = await login(correo.trim(), password);

      if (usuarioAutenticado.rol === 'VENDEDOR') {
        navigate(rutaOrigen && rutaOrigen.startsWith('/ordenes') ? rutaOrigen : '/ordenes', {
          replace: true,
        });
      } else if (usuarioAutenticado.rol === 'ADMIN') {
        navigate(rutaOrigen || '/admin', { replace: true });
      } else {
        navigate(rutaOrigen || '/productos', { replace: true });
      }
    } catch (err) {
      setError(
        extraerMensajeError(err, 'Credenciales incorrectas o cuenta deshabilitada.')
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="container my-5" style={{ maxWidth: '480px' }}>
      <div className="card shadow-sm border p-4 bg-white">
        <div className="text-center mb-4">
          <div className="fs-1">🔐</div>
          <span className="text-warning fw-bold text-uppercase small">MODAEXPRESS</span>
          <h2 className="fw-bold">Iniciar Sesión</h2>
        </div>

        {error && (
          <div className="alert alert-danger py-2" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-bold" htmlFor="loginCorreo">
              Correo electrónico
            </label>
            <input
              id="loginCorreo"
              type="email"
              className="form-control"
              placeholder="ejemplo@correo.cl"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <label className="form-label fw-bold" htmlFor="loginPassword">
              Contraseña
            </label>
            <input
              id="loginPassword"
              type="password"
              className="form-control"
              placeholder="Ingresa tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-dark w-100 py-2 fw-bold"
            disabled={cargando}
          >
            {cargando ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" />
                Ingresando...
              </>
            ) : (
              'Ingresar'
            )}
          </button>
        </form>

        <div className="text-center mt-3">
          <p className="text-muted small mb-0">
            ¿No tienes cuenta?{' '}
            <Link to="/registro" className="text-warning fw-bold text-decoration-none">
              Regístrate aquí
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
};