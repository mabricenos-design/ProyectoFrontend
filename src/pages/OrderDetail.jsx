import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { boletaService } from '../services/boletaService';
import { extraerMensajeError } from '../services/api';
import { useAuth } from '../context/AuthContext';

const BADGE_ESTADO = {
  PENDIENTE: 'bg-warning text-dark',
  PAGADA: 'bg-success text-white',
  ENVIADA: 'bg-info text-dark',
  ENTREGADA: 'bg-primary text-white',
  CANCELADA: 'bg-danger text-white',
  DEVUELTA: 'bg-warning text-dark',
};

const ESTADOS_DISPONIBLES = ['PENDIENTE', 'PAGADA', 'ENVIADA', 'ENTREGADA', 'CANCELADA'];

export const OrderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { rol } = useAuth();

  const [boleta, setBoleta] = useState(null);
  const [nuevoEstado, setNuevoEstado] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [error, setError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  const esAdmin = rol === 'ADMIN';

  useEffect(() => {
    let activo = true;

    const cargarDetalle = async () => {
      try {
        setCargando(true);
        const data = await boletaService.buscarPorId(id);
        if (activo) {
          setBoleta(data);
          setNuevoEstado(data.estado);
          setError('');
        }
      } catch (err) {
        if (activo) {
          setError(extraerMensajeError(err, 'No se pudo cargar el detalle de la boleta.'));
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarDetalle();
    return () => {
      activo = false;
    };
  }, [id]);

  const handleActualizarEstado = async (e) => {
    e.preventDefault();
    setError('');
    setMensajeExito('');

    try {
      setGuardando(true);
      const actualizada = await boletaService.cambiarEstado(boleta.id, nuevoEstado);
      setBoleta(actualizada);
      setMensajeExito(
        nuevoEstado === 'CANCELADA'
          ? 'Boleta cancelada y stock repuesto automáticamente en el inventario.'
          : `Estado actualizado correctamente a ${actualizada.estado}.`
      );
    } catch (err) {
      setError(extraerMensajeError(err, 'No se pudo actualizar el estado de la boleta.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarBoleta = async () => {
    try {
      setGuardando(true);
      await boletaService.eliminar(boleta.id);
      navigate('/ordenes', { replace: true });
    } catch (err) {
      setError(extraerMensajeError(err, 'No se pudo eliminar la boleta.'));
      setConfirmarEliminar(false);
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <main className="container my-5 text-center py-5">
        <div className="spinner-border text-dark" role="status" />
      </main>
    );
  }

  if (error && !boleta) {
    return (
      <main className="container my-5">
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
        <Link to="/ordenes" className="btn btn-dark fw-bold">
          ← Volver a órdenes
        </Link>
      </main>
    );
  }

  const esEstadoFinal = boleta.estado === 'CANCELADA' || boleta.estado === 'DEVUELTA';

  return (
    <main className="container my-5">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <span className="text-warning fw-bold text-uppercase small">DETALLE DE ORDEN</span>
          <h2 className="fw-bold mb-0">Boleta #{boleta.id}</h2>
        </div>
        <Link to="/ordenes" className="btn btn-outline-dark fw-bold">
          ← Volver a órdenes
        </Link>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {mensajeExito && (
        <div className="alert alert-success" role="alert">
          {mensajeExito}
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card p-4 shadow-sm border-0 mb-4 bg-white">
            <div className="row g-2">
              <div className="col-sm-6">
                <p className="mb-1">
                  <strong>Cliente:</strong> {boleta.usuarioNombre}
                </p>
                <p className="mb-0">
                  <strong>Correo:</strong> {boleta.usuarioCorreo}
                </p>
              </div>
              <div className="col-sm-6 text-sm-end">
                <p className="mb-1">
                  <strong>Fecha:</strong> {new Date(boleta.fecha).toLocaleString('es-CL')}
                </p>
                <p className="mb-0">
                  <strong>Estado actual:</strong>{' '}
                  <span className={`badge ${BADGE_ESTADO[boleta.estado] || 'bg-secondary'}`}>
                    {boleta.estado}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="card p-4 shadow-sm border-0 bg-white">
            <h5 className="fw-bold mb-3">Productos incluidos</h5>
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Producto</th>
                    <th>Talla</th>
                    <th>Cant.</th>
                    <th>Precio Unit.</th>
                    <th className="text-end">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {boleta.detalles.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <img
                            src={item.productoImagen}
                            alt={item.productoNombre}
                            style={{ width: '44px', height: '44px', objectFit: 'cover' }}
                            className="rounded border"
                          />
                          <div>
                            <div className="fw-bold">{item.productoNombre}</div>
                            <small className="text-muted">{item.productoId}</small>
                          </div>
                        </div>
                      </td>
                      <td>{item.talla}</td>
                      <td>{item.cantidad}</td>
                      <td>${item.precioUnitario.toLocaleString('es-CL')}</td>
                      <td className="text-end fw-bold">
                        ${item.subtotal.toLocaleString('es-CL')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card p-4 shadow-sm border-0 bg-white mb-4">
            <h5 className="fw-bold mb-3 border-bottom pb-2">Resumen económico</h5>
            <div className="d-flex justify-content-between mb-2">
              <span>Subtotal</span>
              <span>${boleta.subtotal.toLocaleString('es-CL')}</span>
            </div>
            <div className="d-flex justify-content-between mb-3">
              <span>Envío</span>
              <span>${boleta.envio.toLocaleString('es-CL')}</span>
            </div>
            <hr />
            <div className="d-flex justify-content-between fw-bold fs-5">
              <span>Total</span>
              <strong className="text-warning">${boleta.total.toLocaleString('es-CL')}</strong>
            </div>
          </div>

          {/* Controles exclusivos para ADMIN */}
          {esAdmin && (
            <div className="card p-4 shadow-sm border-0 bg-white">
              <h5 className="fw-bold mb-3">Administración de Orden</h5>

              <form onSubmit={handleActualizarEstado}>
                <label htmlFor="selectEstadoBoleta" className="form-label fw-bold small">
                  Cambiar estado de la boleta
                </label>
                <select
                  id="selectEstadoBoleta"
                  className="form-select mb-3"
                  value={nuevoEstado}
                  disabled={esEstadoFinal || guardando}
                  onChange={(e) => setNuevoEstado(e.target.value)}
                >
                  {ESTADOS_DISPONIBLES.map((est) => (
                    <option key={est} value={est}>
                      {est}
                    </option>
                  ))}
                  {boleta.estado === 'DEVUELTA' && (
                    <option value="DEVUELTA">DEVUELTA</option>
                  )}
                </select>

                {esEstadoFinal && (
                  <div className="alert alert-secondary py-2 small">
                    Esta boleta está en estado <strong>{boleta.estado}</strong> y no admite cambios de estado.
                  </div>
                )}

                {!esEstadoFinal && nuevoEstado === 'CANCELADA' && (
                  <div className="alert alert-warning py-2 small">
                    Al cancelar esta boleta se repondrá automáticamente el stock de sus productos.
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-dark w-100 fw-bold mb-3"
                  disabled={
                    guardando ||
                    esEstadoFinal ||
                    nuevoEstado === boleta.estado
                  }
                >
                  Guardar estado
                </button>
              </form>

              <hr />

              {!confirmarEliminar ? (
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm w-100"
                  onClick={() => setConfirmarEliminar(true)}
                  disabled={guardando}
                >
                  Eliminar boleta
                </button>
              ) : (
                <div className="bg-light p-3 rounded border text-center">
                  <p className="small fw-bold text-danger mb-2">
                    ¿Confirmas eliminar esta boleta permanentemente?
                  </p>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-danger btn-sm flex-grow-1 fw-bold"
                      onClick={handleEliminarBoleta}
                      disabled={guardando}
                    >
                      Sí, eliminar
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm flex-grow-1"
                      onClick={() => setConfirmarEliminar(false)}
                      disabled={guardando}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};