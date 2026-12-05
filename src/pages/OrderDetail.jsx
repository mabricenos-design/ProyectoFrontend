import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { boletaService } from '../services/boletaService';
import { pagoService } from '../services/pagoService';
import {
  envioService,
  ESTADOS_ENVIO,
  ETIQUETAS_ESTADO_ENVIO,
} from '../services/envioService';
import {
  devolucionService,
  TIPOS_DEVOLUCION,
  MOTIVOS_DEVOLUCION,
  ESTADOS_DEVOLUCION,
  ETIQUETAS_ESTADO_DEVOLUCION,
} from '../services/devolucionService';
import { extraerMensajeError } from '../services/api';
import { useAuth } from '../context/AuthContext';

const BADGE_ESTADO_ENVIO = {
  PENDIENTE: 'bg-warning text-dark',
  EN_PREPARACION: 'bg-info text-dark',
  DESPACHADO: 'bg-primary text-white',
  EN_TRANSITO: 'bg-primary text-white',
  ENTREGADO: 'bg-success text-white',
};

function formatearFechaLocal(fechaIso) {
  if (!fechaIso) return '—';
  return new Date(`${fechaIso}T12:00:00`).toLocaleDateString('es-CL');
}

export const OrderDetail = () => {
  const { id } = useParams();
  const { rol } = useAuth();

  const [boleta, setBoleta] = useState(null);
  const [pago, setPago] = useState(null);
  const [envio, setEnvio] = useState(null);
  const [devolucion, setDevolucion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ tipo: '', texto: '' });

  // Formulario de solicitud para CLIENTE
  const [mostrarForm, setMostrarForm] = useState(false);
  const [motivo, setMotivo] = useState(MOTIVOS_DEVOLUCION[0].value);
  const [descripcion, setDescripcion] = useState('');

  const esAdmin = rol === 'ADMIN';
  const esCliente = rol === 'CLIENTE';
  const esStaff = rol === 'ADMIN' || rol === 'VENDEDOR';
  const rutaVolver = esCliente ? '/estado-pedido' : esAdmin ? '/admin' : '/ordenes';

  const cargarDetalle = useCallback(async () => {
    try {
      setCargando(true);
      const [boletaRes, pagoRes, envioRes, devRes] = await Promise.allSettled([
        boletaService.buscarPorId(id),
        pagoService.buscarPorBoleta(id),
        envioService.buscarPorBoleta(id),
        esAdmin ? devolucionService.listarTodas() : devolucionService.listarMisDevoluciones(),
      ]);

      if (boletaRes.status === 'rejected') {
        setError(extraerMensajeError(boletaRes.reason, 'No se pudo cargar la orden.'));
        return;
      }

      setBoleta(boletaRes.value);
      setError('');

      if (pagoRes.status === 'fulfilled') {
        setPago(pagoRes.value);
      } else {
        setPago(null);
      }

      if (envioRes.status === 'fulfilled') {
        setEnvio(envioRes.value);
      } else {
        setEnvio(null);
      }

      if (devRes.status === 'fulfilled') {
        const raw = devRes.value;
        const lista = Array.isArray(raw) ? raw : raw?.content || [];
        const asociadas = lista
          .filter((d) => Number(d.pedidoId) === Number(id))
          .sort((a, b) => Number(b.id) - Number(a.id));
        setDevolucion(asociadas[0] || null);
      } else {
        setDevolucion(null);
      }
    } finally {
      setCargando(false);
    }
  }, [id, esAdmin]);

  useEffect(() => {
    cargarDetalle();
  }, [cargarDetalle]);

  const handleActualizarEstadoEnvio = async (nuevoEstado) => {
    if (!envio || nuevoEstado === envio.estado) return;
    try {
      setProcesando(true);
      setFeedback({ tipo: '', texto: '' });
      const actualizado = await envioService.actualizarEstado(envio.id, nuevoEstado);
      setEnvio(actualizado);
      setFeedback({
        tipo: 'success',
        texto: `Estado de envío actualizado a "${ETIQUETAS_ESTADO_ENVIO[nuevoEstado] || nuevoEstado}".`,
      });
    } catch (err) {
      setFeedback({
        tipo: 'danger',
        texto: extraerMensajeError(err, 'No se pudo actualizar el estado del envío.'),
      });
    } finally {
      setProcesando(false);
    }
  };

  const handleCancelarBoleta = async () => {
    try {
      setProcesando(true);
      setFeedback({ tipo: '', texto: '' });
      await boletaService.cambiarEstado(id, 'CANCELADA');
      setFeedback({
        tipo: 'success',
        texto: 'Orden cancelada. El stock fue repuesto y el pago fue reembolsado automáticamente.',
      });
      await cargarDetalle();
    } catch (err) {
      setFeedback({
        tipo: 'danger',
        texto: extraerMensajeError(err, 'No se pudo cancelar la orden.'),
      });
    } finally {
      setProcesando(false);
    }
  };

  const handleCrearSolicitudDevolucion = async (e) => {
    e.preventDefault();
    try {
      setProcesando(true);
      setFeedback({ tipo: '', texto: '' });
      await devolucionService.crear({
        pedidoId: boleta.id,
        tipoDevolucion: TIPOS_DEVOLUCION.REEMBOLSO_TOTAL,
        motivo,
        descripcion,
        detalles: boleta.detalles.map((det) => ({
          detallePedidoId: det.id,
          cantidad: det.cantidad,
          tallaSolicitada: null,
        })),
      });
      setMostrarForm(false);
      setFeedback({
        tipo: 'success',
        texto:
          'Solicitud de devolución enviada. Quedó en espera de aprobación por un administrador.',
      });
      await cargarDetalle();
    } catch (err) {
      setFeedback({
        tipo: 'danger',
        texto: extraerMensajeError(err, 'No se pudo registrar la solicitud de devolución.'),
      });
    } finally {
      setProcesando(false);
    }
  };

  const handleAprobarDevolucion = async () => {
    if (!devolucion) return;
    try {
      setProcesando(true);
      setFeedback({ tipo: '', texto: '' });
      await devolucionService.aprobarSolicitud(
        devolucion,
        'Solicitud de devolución aprobada por administrador'
      );
      setFeedback({
        tipo: 'success',
        texto: 'Solicitud de devolución aprobada correctamente.',
      });
      await cargarDetalle();
    } catch (err) {
      setFeedback({
        tipo: 'danger',
        texto: extraerMensajeError(err, 'No se pudo aprobar la devolución.'),
      });
    } finally {
      setProcesando(false);
    }
  };

  const handleRechazarDevolucion = async () => {
    if (!devolucion) return;
    const motivoRechazo = window.prompt('Indica el motivo del rechazo de la devolución:');
    if (motivoRechazo === null) return;
    if (!motivoRechazo.trim()) {
      setFeedback({ tipo: 'warning', texto: 'Debes indicar un motivo para rechazar.' });
      return;
    }
    try {
      setProcesando(true);
      setFeedback({ tipo: '', texto: '' });
      await devolucionService.rechazarSolicitud(devolucion, motivoRechazo);
      setFeedback({
        tipo: 'info',
        texto: 'La solicitud de devolución fue rechazada.',
      });
      await cargarDetalle();
    } catch (err) {
      setFeedback({
        tipo: 'danger',
        texto: extraerMensajeError(err, 'No se pudo rechazar la devolución.'),
      });
    } finally {
      setProcesando(false);
    }
  };

  if (cargando) {
    return (
      <main className="container my-5 text-center py-5">
        <div className="spinner-border text-dark" role="status" />
      </main>
    );
  }

  if (error || !boleta) {
    return (
      <main className="container my-5">
        <div className="alert alert-danger">{error || 'Orden no encontrada.'}</div>
        <Link to={rutaVolver} className="btn btn-dark fw-bold">
          ← Volver
        </Link>
      </main>
    );
  }

  const devolucionPendienteAdmin =
    esAdmin &&
    devolucion &&
    (devolucion.estado === ESTADOS_DEVOLUCION.SOLICITADA ||
      devolucion.estado === ESTADOS_DEVOLUCION.EN_REVISION);

  const tieneDevolucionActiva =
    devolucion &&
    devolucion.estado !== ESTADOS_DEVOLUCION.RECHAZADA &&
    devolucion.estado !== ESTADOS_DEVOLUCION.CANCELADA;

  const puedeCancelar = esStaff && boleta.estado !== 'CANCELADA' && boleta.estado !== 'DEVUELTA';
  const puedeSolicitarDevolucion =
    esCliente &&
    (boleta.estado === 'PAGADA' || boleta.estado === 'ENTREGADA') &&
    !tieneDevolucionActiva;

  return (
    <main className="container my-5">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <span className="text-warning fw-bold text-uppercase small">DETALLE DE COMPRA</span>
          <h2 className="fw-bold mb-0">Boleta #{boleta.id}</h2>
        </div>
        <Link to={rutaVolver} className="btn btn-outline-dark btn-sm fw-bold">
          ← Volver
        </Link>
      </div>

      {feedback.texto && (
        <div className={`alert alert-${feedback.tipo} shadow-sm`} role="alert">
          {feedback.texto}
        </div>
      )}

      {devolucion && (
        <div
          className={`alert ${
            devolucion.estado === ESTADOS_DEVOLUCION.RECHAZADA
              ? 'alert-danger'
              : devolucion.estado === ESTADOS_DEVOLUCION.APROBADA ||
                devolucion.estado === ESTADOS_DEVOLUCION.FINALIZADA
              ? 'alert-success'
              : 'alert-warning'
          } shadow-sm mb-4`}
        >
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <strong>Solicitud de Devolución #{devolucion.id}:</strong>{' '}
              {ETIQUETAS_ESTADO_DEVOLUCION[devolucion.estado] || devolucion.estado}
              <div className="small mt-1">
                Motivo:{' '}
                <strong>
                  {MOTIVOS_DEVOLUCION.find((m) => m.value === devolucion.motivo)?.label ||
                    devolucion.motivo}
                </strong>
                {devolucion.descripcion ? ` — "${devolucion.descripcion}"` : ''}
              </div>
            </div>
            {devolucionPendienteAdmin && (
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-success btn-sm fw-bold"
                  onClick={handleAprobarDevolucion}
                  disabled={procesando}
                >
                  Aprobar devolución
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm fw-bold"
                  onClick={handleRechazarDevolucion}
                  disabled={procesando}
                >
                  Rechazar
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card border-0 shadow-sm p-4 mb-4">
            <div className="d-flex justify-content-between align-items-center border-bottom pb-3 mb-3">
              <div>
                <p className="mb-1 text-muted small">
                  Fecha: <strong>{new Date(boleta.fecha).toLocaleString('es-CL')}</strong>
                </p>
                <p className="mb-0 text-muted small">
                  Cliente: <strong>{boleta.usuarioNombre}</strong> ({boleta.usuarioCorreo})
                </p>
              </div>
              <span
                className={`badge fs-6 ${
                  boleta.estado === 'CANCELADA' || boleta.estado === 'DEVUELTA'
                    ? 'bg-danger'
                    : 'bg-success'
                }`}
              >
                {boleta.estado}
              </span>
            </div>

            <div className="table-responsive">
              <table className="table align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Producto</th>
                    <th>Talla / Color</th>
                    <th>Cant.</th>
                    <th>Precio</th>
                    <th className="text-end">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {boleta.detalles.map((det) => (
                    <tr key={det.id}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <img
                            src={det.productoImagen}
                            alt={det.productoNombre}
                            className="rounded border"
                            style={{ width: '44px', height: '44px', objectFit: 'cover' }}
                          />
                          <div>
                            <div className="fw-bold">{det.productoNombre}</div>
                            <small className="text-muted">{det.productoId}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {det.talla} / {det.color || 'UNICO'}
                      </td>
                      <td>{det.cantidad}</td>
                      <td>${det.precioUnitario.toLocaleString('es-CL')}</td>
                      <td className="text-end fw-bold">
                        ${det.subtotal.toLocaleString('es-CL')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-top pt-3 text-end">
              <div className="text-muted small">
                Subtotal: <strong>${boleta.subtotal.toLocaleString('es-CL')}</strong>
              </div>
              <div className="text-muted small mb-1">
                Envío: <strong>${boleta.envio.toLocaleString('es-CL')}</strong>
              </div>
              <div className="fs-4 fw-bold">
                Total: ${boleta.total.toLocaleString('es-CL')}
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          {/* Comprobante de Microservicio Pagos (8084) */}
          <div className="card border-0 shadow-sm p-4 mb-4">
            <h5 className="fw-bold border-bottom pb-2 mb-3">Comprobante de Pago</h5>
            {pago ? (
              <>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">Transacción:</span>
                  <span className="fw-bold font-monospace">{pago.codigoTransaccion}</span>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">Estado pago:</span>
                  <span
                    className={`badge ${
                      pago.estado === 'APROBADO'
                        ? 'bg-success'
                        : pago.estado === 'REEMBOLSADO'
                        ? 'bg-warning text-dark'
                        : 'bg-danger'
                    }`}
                  >
                    {pago.estado}
                  </span>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">Medio:</span>
                  <strong className="small">
                    {pago.metodoPago}
                    {pago.ultimosDigitos ? ` (**** ${pago.ultimosDigitos})` : ''}
                  </strong>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">Monto:</span>
                  <strong>${pago.monto.toLocaleString('es-CL')}</strong>
                </div>
                <p className="text-muted small mt-3 mb-0 border-top pt-2">
                  {pago.mensajeGateway}
                </p>
                {pago.motivoReembolso && (
                  <div className="alert alert-warning py-2 px-3 small mt-2 mb-0">
                    <strong>Reembolso:</strong> {pago.motivoReembolso}
                  </div>
                )}
              </>
            ) : (
              <p className="text-muted small mb-0">
                Sin comprobante registrado en el microservicio de pagos para esta orden.
              </p>
            )}
          </div>

          {/* Seguimiento de Microservicio Envíos (8085) */}
          <div className="card border-0 shadow-sm p-4 mb-4">
            <h5 className="fw-bold border-bottom pb-2 mb-3">Seguimiento de Envío</h5>
            {envio ? (
              <>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">Código seguimiento:</span>
                  <span className="fw-bold font-monospace">{envio.codigoSeguimiento}</span>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">Estado envío:</span>
                  <span className={`badge ${BADGE_ESTADO_ENVIO[envio.estado] || 'bg-secondary'}`}>
                    {ETIQUETAS_ESTADO_ENVIO[envio.estado] || envio.estado}
                  </span>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">Tipo despacho:</span>
                  <strong className="small">{envio.tipoDespacho}</strong>
                </div>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="text-muted small">Entrega estimada:</span>
                  <strong className="small">{formatearFechaLocal(envio.fechaEstimada)}</strong>
                </div>
                <div className="text-muted small border-top pt-2 mt-2">
                  <strong>Destino:</strong> {envio.direccion}, {envio.comuna}, {envio.region}
                </div>
                {envio.fechaDespacho && (
                  <div className="text-muted small mt-1">
                    <strong>Despachado el:</strong>{' '}
                    {new Date(envio.fechaDespacho).toLocaleString('es-CL')}
                  </div>
                )}

                {esStaff && boleta.estado !== 'CANCELADA' && (
                  <div className="mt-3 pt-2 border-top">
                    <label className="form-label small fw-bold mb-1">
                      Actualizar estado logístico
                    </label>
                    <select
                      className="form-select form-select-sm"
                      value={envio.estado}
                      onChange={(e) => handleActualizarEstadoEnvio(e.target.value)}
                      disabled={procesando}
                    >
                      {Object.values(ESTADOS_ENVIO).map((est) => (
                        <option key={est} value={est}>
                          {ETIQUETAS_ESTADO_ENVIO[est]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            ) : (
              <p className="text-muted small mb-0">
                Sin despacho registrado en el microservicio de envíos para esta orden.
              </p>
            )}
          </div>

          {/* Acciones de Gestión / Devolución */}
          {(puedeCancelar || puedeSolicitarDevolucion) && (
            <div className="card border-0 shadow-sm p-4">
              <h5 className="fw-bold border-bottom pb-2 mb-3">Acciones de Orden</h5>

              {puedeSolicitarDevolucion && !mostrarForm && (
                <div className="d-grid gap-2 mb-2">
                  <button
                    type="button"
                    className="btn btn-outline-warning text-dark fw-bold"
                    onClick={() => setMostrarForm(true)}
                    disabled={procesando}
                  >
                    Solicitar Devolución
                  </button>
                </div>
              )}

              {mostrarForm && (
                <form onSubmit={handleCrearSolicitudDevolucion} className="mb-3">
                  <div className="mb-2">
                    <label className="form-label small fw-bold">Motivo</label>
                    <select
                      className="form-select form-select-sm"
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                    >
                      {MOTIVOS_DEVOLUCION.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-2">
                    <label className="form-label small fw-bold">Descripción (opcional)</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows="2"
                      value={descripcion}
                      onChange={(e) => setDescripcion(e.target.value)}
                    />
                  </div>
                  <div className="d-flex gap-2">
                    <button
                      type="submit"
                      className="btn btn-warning btn-sm fw-bold flex-grow-1"
                      disabled={procesando}
                    >
                      {procesando ? 'Enviando...' : 'Confirmar solicitud'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setMostrarForm(false)}
                      disabled={procesando}
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}

              {puedeCancelar && (
                <div className="d-grid gap-2">
                  <button
                    type="button"
                    className="btn btn-danger fw-bold"
                    onClick={handleCancelarBoleta}
                    disabled={procesando}
                  >
                    Cancelar Orden y Reembolsar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
};