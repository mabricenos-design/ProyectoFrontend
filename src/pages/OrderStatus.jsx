import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { boletaService } from '../services/boletaService';
import { envioService, ETIQUETAS_ESTADO_ENVIO } from '../services/envioService';
import {
  devolucionService,
  TIPOS_DEVOLUCION,
  MOTIVOS_DEVOLUCION,
  ESTADOS_DEVOLUCION,
  ETIQUETAS_ESTADO_DEVOLUCION,
} from '../services/devolucionService';
import { extraerMensajeError } from '../services/api';

const BADGE_ESTADO = {
  PENDIENTE: 'bg-warning text-dark',
  PAGADA: 'bg-success text-white',
  ENVIADA: 'bg-info text-dark',
  ENTREGADA: 'bg-primary text-white',
  CANCELADA: 'bg-danger text-white',
  DEVUELTA: 'bg-secondary text-white',
};

const BADGE_ENVIO = {
  PENDIENTE: 'bg-warning text-dark',
  EN_PREPARACION: 'bg-info text-dark',
  DESPACHADO: 'bg-primary text-white',
  EN_TRANSITO: 'bg-primary text-white',
  ENTREGADO: 'bg-success text-white',
};

const BADGE_DEVOLUCION = {
  SOLICITADA: 'bg-warning text-dark',
  EN_REVISION: 'bg-info text-dark',
  APROBADA: 'bg-success text-white',
  RECHAZADA: 'bg-danger text-white',
  PRODUCTO_RECIBIDO: 'bg-primary text-white',
  EN_PROCESAMIENTO: 'bg-primary text-white',
  FINALIZADA: 'bg-success text-white',
  CANCELADA: 'bg-secondary text-white',
};

const ESTADOS_DEVOLUCION_ACTIVOS = new Set([
  ESTADOS_DEVOLUCION.SOLICITADA,
  ESTADOS_DEVOLUCION.EN_REVISION,
  ESTADOS_DEVOLUCION.APROBADA,
  ESTADOS_DEVOLUCION.PRODUCTO_RECIBIDO,
  ESTADOS_DEVOLUCION.EN_PROCESAMIENTO,
  ESTADOS_DEVOLUCION.FINALIZADA,
]);

export const OrderStatus = () => {
  const location = useLocation();
  const [boletas, setBoletas] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);
  const [envioActivo, setEnvioActivo] = useState(null);
  const [boletaActivaId, setBoletaActivaId] = useState(
    location.state?.boletaSeleccionadaId || null
  );
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  // Estados del formulario de devolución
  const [mostrarFormDevolucion, setMostrarFormDevolucion] = useState(false);
  const [tipoDevolucion, setTipoDevolucion] = useState(TIPOS_DEVOLUCION.REEMBOLSO_TOTAL);
  const [motivo, setMotivo] = useState(MOTIVOS_DEVOLUCION[0].value);
  const [descripcion, setDescripcion] = useState('');
  const [seleccionItems, setSeleccionItems] = useState({});
  const [enviandoDevolucion, setEnviandoDevolucion] = useState(false);
  const [alertaDevolucion, setAlertaDevolucion] = useState({ tipo: '', texto: '' });

  const mensajeExito = location.state?.mensajeExito || '';

  const cargarDatos = useCallback(async () => {
    try {
      setCargando(true);
      const [boletasRes, devolucionesRes] = await Promise.allSettled([
        boletaService.listarMisBoletas(),
        devolucionService.listarMisDevoluciones(),
      ]);

      if (boletasRes.status === 'rejected') {
        setError(extraerMensajeError(boletasRes.reason, 'No se pudo cargar el historial de pedidos.'));
        return;
      }

      const listaBoletas = Array.isArray(boletasRes.value) ? boletasRes.value : [];
      setBoletas(listaBoletas);
      if (listaBoletas.length > 0) {
        setBoletaActivaId((prev) => prev || listaBoletas[0].id);
      }

      if (devolucionesRes.status === 'fulfilled') {
        const raw = devolucionesRes.value;
        const listaDev = Array.isArray(raw) ? raw : raw?.content || [];
        setDevoluciones(listaDev);
      }

      setError('');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const pedido = boletas.find((b) => b.id === boletaActivaId) || boletas[0];

  useEffect(() => {
    let activo = true;
    if (!pedido?.id) {
      setEnvioActivo(null);
      return;
    }

    envioService
      .buscarPorBoleta(pedido.id)
      .then((data) => {
        if (activo) setEnvioActivo(data);
      })
      .catch(() => {
        if (activo) setEnvioActivo(null);
      });

    return () => {
      activo = false;
    };
  }, [pedido?.id]);

  const abrirFormularioDevolucion = (pedidoActual) => {
    const inicial = {};
    (pedidoActual.detalles || []).forEach((item) => {
      inicial[item.id] = {
        seleccionado: true,
        cantidad: item.cantidad,
        tallaSolicitada: item.talla || '',
      };
    });
    setSeleccionItems(inicial);
    setTipoDevolucion(TIPOS_DEVOLUCION.REEMBOLSO_TOTAL);
    setMotivo(MOTIVOS_DEVOLUCION[0].value);
    setDescripcion('');
    setAlertaDevolucion({ tipo: '', texto: '' });
    setMostrarFormDevolucion(true);
  };

  const handleSolicitarDevolucion = async (e, pedidoActual) => {
    e.preventDefault();
    try {
      setEnviandoDevolucion(true);
      setAlertaDevolucion({ tipo: '', texto: '' });

      const detallesPayload =
        tipoDevolucion === TIPOS_DEVOLUCION.REEMBOLSO_TOTAL
          ? pedidoActual.detalles.map((item) => ({
              detallePedidoId: item.id,
              cantidad: item.cantidad,
              tallaSolicitada: null,
            }))
          : pedidoActual.detalles
              .filter((item) => seleccionItems[item.id]?.seleccionado)
              .map((item) => ({
                detallePedidoId: item.id,
                cantidad: Number(seleccionItems[item.id]?.cantidad || item.cantidad),
                tallaSolicitada:
                  tipoDevolucion === TIPOS_DEVOLUCION.CAMBIO_PRODUCTO
                    ? seleccionItems[item.id]?.tallaSolicitada || item.talla
                    : null,
              }));

      if (detallesPayload.length === 0) {
        setAlertaDevolucion({
          tipo: 'warning',
          texto: 'Debes seleccionar al menos un producto para solicitar la devolución.',
        });
        return;
      }

      await devolucionService.crear({
        pedidoId: pedidoActual.id,
        tipoDevolucion,
        motivo,
        descripcion,
        detalles: detallesPayload,
      });

      setMostrarFormDevolucion(false);
      setAlertaDevolucion({
        tipo: 'success',
        texto:
          'Solicitud de devolución enviada. Quedó en estado "En espera de aprobación" hasta que un administrador la revise.',
      });
      await cargarDatos();
    } catch (err) {
      setAlertaDevolucion({
        tipo: 'danger',
        texto: extraerMensajeError(err, 'No se pudo registrar la solicitud de devolución.'),
      });
    } finally {
      setEnviandoDevolucion(false);
    }
  };

  if (cargando) {
    return (
      <main className="container my-5 text-center py-5">
        <div className="spinner-border text-dark" role="status">
          <span className="visually-hidden">Cargando pedidos...</span>
        </div>
        <p className="text-muted mt-2">Consultando tus pedidos...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="container my-5">
        <div className="alert alert-danger text-center" role="alert">
          {error}
        </div>
      </main>
    );
  }

  if (boletas.length === 0) {
    return (
      <main className="container my-5 text-center">
        <div className="card p-5 shadow-sm border-0">
          <p className="fs-5 text-muted">No tienes ningún pedido registrado en este momento.</p>
          <div>
            <Link to="/productos" className="btn btn-dark fw-bold">
              Ir al catálogo
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const devolucionesDelPedido = devoluciones
    .filter((d) => Number(d.pedidoId) === Number(pedido.id))
    .sort((a, b) => Number(b.id) - Number(a.id));
  const ultimaDevolucion = devolucionesDelPedido[0] || null;

  const tieneDevolucionActiva =
    ultimaDevolucion && ESTADOS_DEVOLUCION_ACTIVOS.has(ultimaDevolucion.estado);

  const puedeSolicitarDevolucion =
    (pedido.estado === 'PAGADA' || pedido.estado === 'ENTREGADA') && !tieneDevolucionActiva;

  return (
    <main className="container my-5">
      <div className="text-center mb-4">
        <div className="fs-1">📦</div>
        <h2 className="fw-bold">Estado de tu Pedido</h2>
      </div>

      {mensajeExito && (
        <div className="alert alert-success text-center shadow-sm" role="alert">
          {mensajeExito}
        </div>
      )}

      {alertaDevolucion.texto && (
        <div className={`alert alert-${alertaDevolucion.tipo} shadow-sm`} role="alert">
          {alertaDevolucion.texto}
        </div>
      )}

      {/* Selector si el usuario tiene más de una boleta */}
      {boletas.length > 1 && (
        <div className="mb-4 d-flex align-items-center justify-content-end gap-2">
          <label htmlFor="selectorBoleta" className="fw-bold small mb-0">
            Historial de compras:
          </label>
          <select
            id="selectorBoleta"
            className="form-select form-select-sm w-auto"
            value={pedido.id}
            onChange={(e) => {
              setBoletaActivaId(Number(e.target.value));
              setMostrarFormDevolucion(false);
              setAlertaDevolucion({ tipo: '', texto: '' });
            }}
          >
            {boletas.map((b) => (
              <option key={b.id} value={b.id}>
                Boleta #{b.id} — {new Date(b.fecha).toLocaleDateString('es-CL')} ($
                {b.total.toLocaleString('es-CL')})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card p-4 shadow-sm border-0 mb-3 bg-light">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <div>
                <p className="mb-1">
                  <strong>N° Boleta:</strong> #{pedido.id}
                </p>
                <p className="mb-1">
                  <strong>Fecha de compra:</strong>{' '}
                  {new Date(pedido.fecha).toLocaleString('es-CL')}
                </p>
                <p className="mb-1">
                  <strong>Cliente:</strong> {pedido.usuarioNombre} ({pedido.usuarioCorreo})
                </p>
                <p className="mb-0">
                  <strong>Estado del pedido:</strong>{' '}
                  <span className={`badge ${BADGE_ESTADO[pedido.estado] || 'bg-secondary'}`}>
                    {pedido.estado}
                  </span>
                </p>
              </div>

              <Link
                to={`/ordenes/${pedido.id}`}
                className="btn btn-sm btn-outline-dark fw-bold"
              >
                Ver comprobante
              </Link>
            </div>

            {envioActivo && (
              <div className="border-top mt-3 pt-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
                  <span>
                    <strong>Código de seguimiento:</strong>{' '}
                    <span className="font-monospace fw-bold">
                      {envioActivo.codigoSeguimiento}
                    </span>
                  </span>
                  <span className={`badge ${BADGE_ENVIO[envioActivo.estado] || 'bg-secondary'}`}>
                    {ETIQUETAS_ESTADO_ENVIO[envioActivo.estado] || envioActivo.estado}
                  </span>
                </div>
                <p className="small text-muted mb-1">
                  <strong>Destino:</strong> {envioActivo.direccion}, {envioActivo.comuna},{' '}
                  {envioActivo.region} ({envioActivo.tipoDespacho})
                </p>
                {envioActivo.fechaEstimada && (
                  <p className="small text-muted mb-0">
                    <strong>Entrega estimada:</strong>{' '}
                    {new Date(`${envioActivo.fechaEstimada}T12:00:00`).toLocaleDateString('es-CL')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Estado de la solicitud de devolución (si existe) */}
          {ultimaDevolucion && (
            <div
              className={`alert ${
                ultimaDevolucion.estado === ESTADOS_DEVOLUCION.RECHAZADA
                  ? 'alert-danger'
                  : ultimaDevolucion.estado === ESTADOS_DEVOLUCION.APROBADA ||
                    ultimaDevolucion.estado === ESTADOS_DEVOLUCION.FINALIZADA
                  ? 'alert-success'
                  : 'alert-warning'
              } shadow-sm mb-3`}
              role="alert"
            >
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
                <strong>Solicitud de Devolución #{ultimaDevolucion.id}</strong>
                <span
                  className={`badge ${
                    BADGE_DEVOLUCION[ultimaDevolucion.estado] || 'bg-secondary'
                  }`}
                >
                  {ETIQUETAS_ESTADO_DEVOLUCION[ultimaDevolucion.estado] ||
                    ultimaDevolucion.estado}
                </span>
              </div>
              <p className="small mb-1">
                <strong>Tipo:</strong> {ultimaDevolucion.tipoDevolucion.replace('_', ' ')} |{' '}
                <strong>Motivo:</strong>{' '}
                {MOTIVOS_DEVOLUCION.find((m) => m.value === ultimaDevolucion.motivo)?.label ||
                  ultimaDevolucion.motivo}
              </p>
              {ultimaDevolucion.descripcion && (
                <p className="small mb-1">
                  <strong>Detalle enviado:</strong> {ultimaDevolucion.descripcion}
                </p>
              )}
              <p className="small mb-0 text-muted">
                Solicitada el{' '}
                {new Date(ultimaDevolucion.fechaSolicitud).toLocaleString('es-CL')}
                {ultimaDevolucion.fechaResolucion &&
                  ` • Resuelta el ${new Date(
                    ultimaDevolucion.fechaResolucion
                  ).toLocaleString('es-CL')}`}
              </p>
            </div>
          )}

          {/* Formulario de solicitud de devolución */}
          {mostrarFormDevolucion && (
            <div className="card p-4 shadow-sm border-warning mb-3">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Solicitar Devolución — Boleta #{pedido.id}</h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setMostrarFormDevolucion(false)}
                  aria-label="Cerrar"
                />
              </div>

              <form onSubmit={(e) => handleSolicitarDevolucion(e, pedido)}>
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label fw-bold small">Tipo de solicitud</label>
                    <select
                      className="form-select"
                      value={tipoDevolucion}
                      onChange={(e) => setTipoDevolucion(e.target.value)}
                    >
                      <option value={TIPOS_DEVOLUCION.REEMBOLSO_TOTAL}>
                        Reembolso total (todos los productos)
                      </option>
                      <option value={TIPOS_DEVOLUCION.REEMBOLSO_PARCIAL}>
                        Reembolso parcial (seleccionar prendas)
                      </option>
                      <option value={TIPOS_DEVOLUCION.CAMBIO_PRODUCTO}>
                        Cambio de talla / producto
                      </option>
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-bold small">Motivo de devolución</label>
                    <select
                      className="form-select"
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
                </div>

                {tipoDevolucion !== TIPOS_DEVOLUCION.REEMBOLSO_TOTAL && (
                  <div className="mb-3 border rounded p-3 bg-light">
                    <label className="form-label fw-bold small mb-2">
                      Selecciona las prendas a devolver:
                    </label>
                    {pedido.detalles.map((item) => {
                      const sel = seleccionItems[item.id] || {
                        seleccionado: false,
                        cantidad: item.cantidad,
                        tallaSolicitada: item.talla,
                      };
                      return (
                        <div
                          key={item.id}
                          className="d-flex justify-content-between align-items-center py-2 border-bottom gap-2 flex-wrap"
                        >
                          <div className="form-check">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              id={`item-dev-${item.id}`}
                              checked={sel.seleccionado}
                              onChange={(e) =>
                                setSeleccionItems((prev) => ({
                                  ...prev,
                                  [item.id]: { ...sel, seleccionado: e.target.checked },
                                }))
                              }
                            />
                            <label
                              className="form-check-label small fw-bold"
                              htmlFor={`item-dev-${item.id}`}
                            >
                              {item.productoNombre} (Talla {item.talla})
                            </label>
                          </div>

                          {sel.seleccionado && (
                            <div className="d-flex align-items-center gap-2">
                              <span className="small text-muted">Cant:</span>
                              <input
                                type="number"
                                min={1}
                                max={item.cantidad}
                                className="form-control form-control-sm"
                                style={{ width: '70px' }}
                                value={sel.cantidad}
                                onChange={(e) =>
                                  setSeleccionItems((prev) => ({
                                    ...prev,
                                    [item.id]: {
                                      ...sel,
                                      cantidad: Math.min(
                                        item.cantidad,
                                        Math.max(1, Number(e.target.value))
                                      ),
                                    },
                                  }))
                                }
                              />
                              {tipoDevolucion === TIPOS_DEVOLUCION.CAMBIO_PRODUCTO && (
                                <input
                                  type="text"
                                  placeholder="Nueva talla"
                                  className="form-control form-control-sm"
                                  style={{ width: '100px' }}
                                  value={sel.tallaSolicitada}
                                  onChange={(e) =>
                                    setSeleccionItems((prev) => ({
                                      ...prev,
                                      [item.id]: { ...sel, tallaSolicitada: e.target.value },
                                    }))
                                  }
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mb-3">
                  <label className="form-label fw-bold small">
                    Comentarios adicionales (opcional)
                  </label>
                  <textarea
                    className="form-control"
                    rows="2"
                    maxLength={1000}
                    placeholder="Describe brevemente el problema con tu pedido..."
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                  />
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => setMostrarFormDevolucion(false)}
                    disabled={enviandoDevolucion}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn btn-warning fw-bold btn-sm"
                    disabled={enviandoDevolucion}
                  >
                    {enviandoDevolucion ? 'Enviando solicitud...' : 'Enviar solicitud de devolución'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="card p-4 shadow-sm border-0">
            <h5 className="fw-bold mb-3">Prendas compradas</h5>
            {pedido.detalles.map((item) => (
              <div
                className="d-flex justify-content-between align-items-center py-2 border-bottom"
                key={item.id}
              >
                <div className="d-flex align-items-center gap-3">
                  <img
                    src={item.productoImagen}
                    alt={item.productoNombre}
                    style={{ width: '50px', height: '50px', objectFit: 'cover' }}
                    className="rounded border"
                  />
                  <div>
                    <strong>{item.productoNombre}</strong>
                    <p className="text-muted small mb-0">
                      Talla: {item.talla} | Cantidad: {item.cantidad} | Unitario: $
                      {item.precioUnitario.toLocaleString('es-CL')}
                    </p>
                  </div>
                </div>
                <strong>${item.subtotal.toLocaleString('es-CL')}</strong>
              </div>
            ))}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card p-4 shadow-sm border-0">
            <h4 className="fw-bold mb-3 border-bottom pb-2">Total pagado</h4>
            <div className="d-flex justify-content-between mb-2">
              <span>Subtotal</span>
              <span>${pedido.subtotal.toLocaleString('es-CL')}</span>
            </div>
            <div className="d-flex justify-content-between mb-3">
              <span>Envío</span>
              <span>${pedido.envio.toLocaleString('es-CL')}</span>
            </div>
            <hr />
            <div className="d-flex justify-content-between fw-bold fs-5 mb-4">
              <span>Total final</span>
              <strong className="text-warning">${pedido.total.toLocaleString('es-CL')}</strong>
            </div>

            <div className="d-grid gap-2">
              {puedeSolicitarDevolucion && !mostrarFormDevolucion && (
                <button
                  type="button"
                  className="btn btn-outline-warning text-dark fw-bold"
                  onClick={() => abrirFormularioDevolucion(pedido)}
                >
                  Solicitar Devolución
                </button>
              )}

              <Link to="/productos" className="btn btn-dark w-100 fw-bold">
                Seguir comprando
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};