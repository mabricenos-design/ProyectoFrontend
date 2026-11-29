import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extraerMensajeError } from '../services/api';

export const Register = () => {
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  const { registro } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!nombre.trim() || !correo.trim()) {
      setError('Todos los campos son obligatorios.');
      return;
    }

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (password !== confirmarPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    try {
      setCargando(true);
      await registro(nombre.trim(), correo.trim(), password);
      navigate('/productos', { replace: true });
    } catch (err) {
      setError(
        extraerMensajeError(err, 'No se pudo completar el registro. Inténtalo nuevamente.')
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="container my-5" style={{ maxWidth: '500px' }}>
      <div className="card shadow-sm border p-4 bg-white">
        <div className="text-center mb-4">
          <div className="fs-1">👤</div>
          <span className="text-warning fw-bold text-uppercase small">MODAEXPRESS</span>
          <h2 className="fw-bold">Crear Cuenta</h2>
        </div>

        {error && (
          <div className="alert alert-danger py-2" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-bold" htmlFor="regNombre">
              Nombre completo
            </label>
            <input
              id="regNombre"
              type="text"
              className="form-control"
              placeholder="Ej: Juan Pérez"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold" htmlFor="regCorreo">
              Correo electrónico
            </label>
            <input
              id="regCorreo"
              type="email"
              className="form-control"
              placeholder="ejemplo@correo.cl"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold" htmlFor="regPassword">
              Contraseña
            </label>
            <input
              id="regPassword"
              type="password"
              className="form-control"
              placeholder="Mínimo 8 caracteres"
              minLength="8"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <label className="form-label fw-bold" htmlFor="regConfirmar">
              Confirmar contraseña
            </label>
            <input
              id="regConfirmar"
              type="password"
              className="form-control"
              placeholder="Repite tu contraseña"
              minLength="8"
              value={confirmarPassword}
              onChange={(e) => setConfirmarPassword(e.target.value)}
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
                Creando cuenta...
              </>
            ) : (
              'Registrarse'
            )}
          </button>
        </form>

        <div className="text-center mt-3">
          <p className="text-muted small mb-0">
            ¿Ya tienes cuenta?{' '}
            <Link to="/login" className="text-warning fw-bold text-decoration-none">
              Inicia sesión aquí
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
};