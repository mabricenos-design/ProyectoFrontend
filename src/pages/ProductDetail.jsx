import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { productoService } from '../services/productoService';
import { inventarioService } from '../services/inventarioService';
import { boletaService } from '../services/boletaService';
import { resenaService, OPCIONES_CALCE } from '../services/resenaService';
import { extraerMensajeError } from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const RESUMEN_INICIAL = {
  totalResenas: 0,
  promedioCalificacion: 0,
  calcePequeno: 0,
  calceJusto: 0,
  calceGrande: 0,
  resenas: [],
};

const ETIQUETA_CALCE_CORTA = {
  PEQUENO: 'Queda pequeña',
  JUSTO: 'Calce fiel a la talla',
  GRANDE: 'Queda holgada',
};

function renderEstrellas(valor) {
  const redondeado = Math.round(Number(valor) || 0);
  return '★'.repeat(redondeado) + '☆'.repeat(Math.max(0, 5 - redondeado));
}

export const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { agregarAlCarrito } = useCart();
  const { estaAutenticado, rol } = useAuth();

  const [producto, setProducto] = useState(null);
  const [variantes, setVariantes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [mensajeAlerta, setMensajeAlerta] = useState('');

  const [talla, setTalla] = useState('M');
  const [color, setColor] = useState('UNICO');
  const [cantidad, setCantidad] = useState(1);

  // Estados de Reseñas y Compra Verificada (MS Reseñas - 8090)
  const [resumenResenas, setResumenResenas] = useState(RESUMEN_INICIAL);
  const [comprasElegibles, setComprasElegibles] = useState([]);
  const [boletaSeleccionada, setBoletaSeleccionada] = useState('');
  const [calificacion, setCalificacion] = useState(5);
  const [calce, setCalce] = useState('JUSTO');
  const [comentario, setComentario] = useState('');
  const [enviandoResena, setEnviandoResena] = useState(false);
  const [feedbackResena, setFeedbackResena] = useState({ tipo: '', texto: '' });

  const cargarResenasYCompras = useCallback(async () => {
    try {
      const dataResumen = await resenaService.obtenerPorProducto(id);
      setResumenResenas(dataResumen || RESUMEN_INICIAL);
    } catch {
      setResumenResenas(RESUMEN_INICIAL);
    }

    const esCliente = rol === 'CLIENTE' || rol === 'ROLE_CLIENTE';
    if (!estaAutenticado || !esCliente) {
      setComprasElegibles([]);
      return;
    }

    const [boletasRes, resenasRes] = await Promise.allSettled([
      boletaService.listarMisBoletas(),
      resenaService.listarMisResenas(),
    ]);

    if (boletasRes.status !== 'fulfilled') {
      setComprasElegibles([]);
      return;
    }

    const misBoletas = Array.isArray(boletasRes.value) ? boletasRes.value : [];
    const misResenas =
      resenasRes.status === 'fulfilled' && Array.isArray(resenasRes.value)
        ? resenasRes.value
        : [];

    const boletasYaResenadas = new Set(
      misResenas
        .filter((r) => String(r.productoId).toUpperCase() === String(id).toUpperCase())
        .map((r) => Number(r.boletaId))
    );

    const elegibles = [];
    misBoletas.forEach((b) => {
      const estado = String(b.estado || '').trim().toUpperCase();
      const estadoValido = estado === 'PAGADA' || estado === 'ENTREGADA';
      if (!estadoValido || boletasYaResenadas.has(Number(b.id))) return;

      const detalleCoincidente = (b.detalles || []).find(
        (det) =>
          String(det.productoId || det.producto?.id || '').toUpperCase() ===
          String(id).toUpperCase()
      );

      if (detalleCoincidente) {
        elegibles.push({
          boletaId: b.id,
          talla: detalleCoincidente.talla || 'UNICO',
          fecha: b.fecha,
        });
      }
    });

    setComprasElegibles(elegibles);
    setBoletaSeleccionada(elegibles.length > 0 ? String(elegibles[0].boletaId) : '');
  }, [id, estaAutenticado, rol]);

  useEffect(() => {
    let activo = true;

    const cargarProductoEInventario = async () => {
      try {
        setCargando(true);
        const [prodRes, invRes] = await Promise.allSettled([
          productoService.buscarPorId(id),
          inventarioService.listarPorProducto(id),
        ]);

        if (!activo) return;

        if (prodRes.status === 'rejected') {
          setErrorCarga(
            extraerMensajeError(prodRes.reason, 'No se pudo cargar el detalle del producto.')
          );
          return;
        }

        setProducto(prodRes.value);
        setErrorCarga('');

        if (invRes.status === 'fulfilled' && Array.isArray(invRes.value) && invRes.value.length > 0) {
          setVariantes(invRes.value);
          const primeraConStock = invRes.value.find((v) => v.stockDisponible > 0) || invRes.value[0];
          setTalla(primeraConStock.talla);
          setColor(primeraConStock.color);
        } else {
          setVariantes([]);
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarProductoEInventario();
    cargarResenasYCompras();

    return () => {
      activo = false;
    };
  }, [id, cargarResenasYCompras]);

  const tallasDisponibles = useMemo(() => {
    if (variantes.length === 0) return ['S', 'M', 'L', 'XL'];
    return [...new Set(variantes.map((v) => v.talla))];
  }, [variantes]);

  const coloresDisponibles = useMemo(() => {
    if (variantes.length === 0) return ['UNICO'];
    const coloresDeTalla = variantes.filter((v) => v.talla === talla).map((v) => v.color);
    return coloresDeTalla.length > 0
      ? [...new Set(coloresDeTalla)]
      : [...new Set(variantes.map((v) => v.color))];
  }, [variantes, talla]);

  useEffect(() => {
    if (coloresDisponibles.length > 0 && !coloresDisponibles.includes(color)) {
      setColor(coloresDisponibles[0]);
    }
  }, [coloresDisponibles, color]);

  const varianteSeleccionada = useMemo(() => {
    return variantes.find((v) => v.talla === talla && v.color === color) || null;
  }, [variantes, talla, color]);

  const stockActual = useMemo(() => {
    if (variantes.length > 0) {
      return varianteSeleccionada ? varianteSeleccionada.stockDisponible : 0;
    }
    return producto?.stock ?? 0;
  }, [variantes, varianteSeleccionada, producto]);

  const handleAgregar = () => {
    setMensajeAlerta('');

    if (!estaAutenticado) {
      navigate('/login', { state: { from: { pathname: `/detalle/${id}` } } });
      return;
    }

    const cantNum = parseInt(cantidad, 10);
    if (isNaN(cantNum) || cantNum <= 0) {
      setMensajeAlerta('Debes ingresar una cantidad válida mayor a 0.');
      return;
    }

    if (stockActual <= 0) {
      setMensajeAlerta('No hay stock disponible para la talla y color seleccionados.');
      return;
    }

    const exito = agregarAlCarrito(producto, cantNum, talla, color, stockActual);
    if (exito) {
      navigate('/carrito');
    } else {
      setMensajeAlerta('La cantidad seleccionada (sumada a tu carrito) supera el stock disponible.');
    }
  };

  const handlePublicarResena = async (e) => {
    e.preventDefault();
    setFeedbackResena({ tipo: '', texto: '' });

    if (!boletaSeleccionada) {
      setFeedbackResena({ tipo: 'warning', texto: 'Selecciona una compra verificada.' });
      return;
    }

    if (!comentario.trim()) {
      setFeedbackResena({ tipo: 'warning', texto: 'Escribe un comentario sobre tu experiencia.' });
      return;
    }

    const compraActiva = comprasElegibles.find(
      (c) => String(c.boletaId) === String(boletaSeleccionada)
    );

    try {
      setEnviandoResena(true);
      await resenaService.crear({
        productoId: producto.id,
        boletaId: Number(boletaSeleccionada),
        calificacion: Number(calificacion),
        tallaComprada: compraActiva?.talla || talla,
        calce,
        comentario: comentario.trim(),
      });

      setComentario('');
      setCalificacion(5);
      setCalce('JUSTO');
      setFeedbackResena({
        tipo: 'success',
        texto: '¡Gracias! Tu reseña de compra verificada ya está publicada.',
      });
      await cargarResenasYCompras();
    } catch (err) {
      setFeedbackResena({
        tipo: 'danger',
        texto: extraerMensajeError(err, 'No se pudo publicar la reseña.'),
      });
    } finally {
      setEnviandoResena(false);
    }
  };

  if (cargando) {
    return (
      <main className="container my-5 text-center py-5">
        <div className="spinner-border text-dark" role="status">
          <span className="visually-hidden">Cargando detalle...</span>
        </div>
      </main>
    );
  }

  if (errorCarga || !producto) {
    return (
      <main className="container my-5">
        <div className="alert alert-danger text-center" role="alert">
          {errorCarga || 'Producto no encontrado.'}
        </div>
        <div className="text-center">
          <Link to="/productos" className="btn btn-dark fw-bold">
            ← Volver al catálogo
          </Link>
        </div>
      </main>
    );
  }

  const esVendedor = rol === 'VENDEDOR';
  const totalResenas = resumenResenas.totalResenas || 0;
  const pctPequeno = totalResenas ? Math.round((resumenResenas.calcePequeno / totalResenas) * 100) : 0;
  const pctJusto = totalResenas ? Math.round((resumenResenas.calceJusto / totalResenas) * 100) : 0;
  const pctGrande = totalResenas ? Math.round((resumenResenas.calceGrande / totalResenas) * 100) : 0;

  return (
    <main className="container my-5">
      {/* Tarjeta principal del producto */}
      <div className="card border-0 shadow p-4 mb-5">
        <div className="row g-4 align-items-center">
          <div className="col-md-6">
            <img
              src={producto.imagen}
              alt={producto.nombre}
              className="img-fluid rounded border"
              style={{ maxHeight: '400px', width: '100%', objectFit: 'cover' }}
            />
          </div>
          <div className="col-md-6">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="badge bg-warning text-dark">{producto.categoriaNombre}</span>
              {totalResenas > 0 && (
                <span className="small fw-bold text-dark">
                  <span className="text-warning me-1">★</span>
                  {resumenResenas.promedioCalificacion.toFixed(1)} ({totalResenas}{' '}
                  {totalResenas === 1 ? 'reseña' : 'reseñas'})
                </span>
              )}
            </div>

            <h2 className="fw-bold">{producto.nombre}</h2>
            <p className="text-muted">
              Código: <strong>{producto.id}</strong>
            </p>

            <div className="d-flex align-items-baseline gap-3 mb-3 border-bottom pb-3">
              <strong className="fs-2">${producto.precio.toLocaleString('es-CL')}</strong>
              <span className={`fw-bold ${stockActual > 0 ? 'text-success' : 'text-danger'}`}>
                {stockActual > 0
                  ? `Stock disponible: ${stockActual} unidades`
                  : 'Agotado en esta combinación'}
              </span>
            </div>

            <p className="text-secondary">{producto.descripcion}</p>

            {mensajeAlerta && (
              <div className="alert alert-warning py-2" role="alert">
                {mensajeAlerta}
              </div>
            )}

            {esVendedor ? (
              <div className="alert alert-info mt-3" role="alert">
                Modo consulta (<strong>VENDEDOR</strong>): las opciones de compra están deshabilitadas para este perfil.
              </div>
            ) : (
              <>
                <div className="row g-3 my-3">
                  <div className="col-4">
                    <label className="form-label fw-bold" htmlFor="selectTalla">
                      Talla:
                    </label>
                    <select
                      id="selectTalla"
                      className="form-select"
                      value={talla}
                      onChange={(e) => setTalla(e.target.value)}
                    >
                      {tallasDisponibles.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-4">
                    <label className="form-label fw-bold" htmlFor="selectColor">
                      Color:
                    </label>
                    <select
                      id="selectColor"
                      className="form-select"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                    >
                      {coloresDisponibles.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-4">
                    <label className="form-label fw-bold" htmlFor="inputCantidad">
                      Cantidad:
                    </label>
                    <input
                      id="inputCantidad"
                      type="number"
                      className="form-control"
                      value={cantidad}
                      min="1"
                      max={Math.max(1, stockActual)}
                      disabled={stockActual === 0}
                      onChange={(e) => setCantidad(e.target.value)}
                    />
                  </div>
                </div>

                <div className="d-grid gap-2 mb-2">
                  <button
                    type="button"
                    className="btn btn-dark py-2 fw-bold"
                    onClick={handleAgregar}
                    disabled={stockActual === 0}
                  >
                    {stockActual > 0 ? 'Agregar al carrito' : 'Sin Stock'}
                  </button>
                </div>
              </>
            )}

            <div className="d-grid mt-2">
              <Link to="/productos" className="btn btn-outline-secondary">
                ← Volver al catálogo
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Sección de Reseñas y Guía de Calce (MS Reseñas - 8090) */}
      <div className="row g-4">
        <div className="col-lg-4">
          {/* Resumen de Calificación y Calce */}
          <div className="card border-0 shadow-sm p-4 mb-4 bg-white">
            <h5 className="fw-bold border-bottom pb-2 mb-3">Opiniones y Guía de Calce</h5>

            <div className="d-flex align-items-center gap-3 mb-3">
              <div className="display-5 fw-bold mb-0">
                {totalResenas > 0 ? resumenResenas.promedioCalificacion.toFixed(1) : '—'}
              </div>
              <div>
                <div className="text-warning fs-5">
                  {renderEstrellas(resumenResenas.promedioCalificacion)}
                </div>
                <small className="text-muted">
                  Basado en {totalResenas} {totalResenas === 1 ? 'compra verificada' : 'compras verificadas'}
                </small>
              </div>
            </div>

            {totalResenas > 0 && (
              <div className="border-top pt-3">
                <p className="small fw-bold mb-2">¿Cómo queda la talla?</p>

                <div className="mb-2">
                  <div className="d-flex justify-content-between small mb-1">
                    <span>Queda pequeña</span>
                    <strong>{pctPequeno}%</strong>
                  </div>
                  <div className="progress" style={{ height: '6px' }}>
                    <div
                      className="progress-bar bg-warning"
                      style={{ width: `${pctPequeno}%` }}
                    />
                  </div>
                </div>

                <div className="mb-2">
                  <div className="d-flex justify-content-between small mb-1">
                    <span>Calce perfecto</span>
                    <strong>{pctJusto}%</strong>
                  </div>
                  <div className="progress" style={{ height: '6px' }}>
                    <div
                      className="progress-bar bg-success"
                      style={{ width: `${pctJusto}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="d-flex justify-content-between small mb-1">
                    <span>Queda holgada</span>
                    <strong>{pctGrande}%</strong>
                  </div>
                  <div className="progress" style={{ height: '6px' }}>
                    <div
                      className="progress-bar bg-info"
                      style={{ width: `${pctGrande}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Formulario solo visible si el cliente compró esta prenda */}
          {comprasElegibles.length > 0 && (
            <div className="card border-0 shadow-sm p-4 bg-white">
              <h5 className="fw-bold border-bottom pb-2 mb-3">Evalúa tu Compra</h5>

              {feedbackResena.texto && (
                <div className={`alert alert-${feedbackResena.tipo} py-2 small`} role="alert">
                  {feedbackResena.texto}
                </div>
              )}

              <form onSubmit={handlePublicarResena}>
                <div className="mb-2">
                  <label className="form-label small fw-bold">Compra verificada</label>
                  <select
                    className="form-select form-select-sm"
                    value={boletaSeleccionada}
                    onChange={(e) => setBoletaSeleccionada(e.target.value)}
                    disabled={enviandoResena}
                  >
                    {comprasElegibles.map((c) => (
                      <option key={c.boletaId} value={c.boletaId}>
                        Boleta #{c.boletaId} — Talla {c.talla} (
                        {new Date(c.fecha).toLocaleDateString('es-CL')})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-2">
                  <label className="form-label small fw-bold">Calificación</label>
                  <select
                    className="form-select form-select-sm"
                    value={calificacion}
                    onChange={(e) => setCalificacion(Number(e.target.value))}
                    disabled={enviandoResena}
                  >
                    <option value={5}>★★★★★ (5 - Excelente)</option>
                    <option value={4}>★★★★☆ (4 - Muy bueno)</option>
                    <option value={3}>★★★☆☆ (3 - Aceptable)</option>
                    <option value={2}>★★☆☆☆ (2 - Regular)</option>
                    <option value={1}>★☆☆☆☆ (1 - Malo)</option>
                  </select>
                </div>

                <div className="mb-2">
                  <label className="form-label small fw-bold">¿Cómo te quedó la talla?</label>
                  <select
                    className="form-select form-select-sm"
                    value={calce}
                    onChange={(e) => setCalce(e.target.value)}
                    disabled={enviandoResena}
                  >
                    {OPCIONES_CALCE.map((op) => (
                      <option key={op.value} value={op.value}>
                        {op.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <label className="form-label small fw-bold">Comentario</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows="3"
                    maxLength={1000}
                    placeholder="Cuéntanos sobre la tela, terminaciones y talla..."
                    value={comentario}
                    onChange={(e) => setComentario(e.target.value)}
                    disabled={enviandoResena}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-dark btn-sm w-100 fw-bold py-2"
                  disabled={enviandoResena}
                >
                  {enviandoResena ? 'Publicando...' : 'Publicar Reseña'}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Listado de Reseñas Publicadas */}
        <div className="col-lg-8">
          <div className="card border-0 shadow-sm p-4 bg-white">
            <h5 className="fw-bold border-bottom pb-2 mb-3">
              Reseñas de Clientes ({totalResenas})
            </h5>

            {totalResenas === 0 ? (
              <p className="text-muted mb-0 py-3">
                Aún no hay reseñas para esta prenda. Si ya la compraste, podrás evaluarla desde aquí.
              </p>
            ) : (
              resumenResenas.resenas.map((res) => (
                <div key={res.id} className="border-bottom py-3">
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-1">
                    <div>
                      <strong>{res.usuarioNombre}</strong>{' '}
                      <span className="badge bg-success-subtle text-success border border-success-subtle ms-1">
                        ✓ Compra verificada
                      </span>
                    </div>
                    <small className="text-muted">
                      {new Date(res.fechaCreacion).toLocaleDateString('es-CL')}
                    </small>
                  </div>

                  <div className="d-flex align-items-center gap-2 mb-2">
                    <span className="text-warning fw-bold">{renderEstrellas(res.calificacion)}</span>
                    {res.tallaComprada && (
                      <span className="badge bg-light text-dark border">
                        Talla: {res.tallaComprada}
                      </span>
                    )}
                    <span className="badge bg-light text-dark border">
                      {ETIQUETA_CALCE_CORTA[res.calce] || res.calce}
                    </span>
                  </div>

                  <p className="mb-0 text-secondary">{res.comentario}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </main>
  );
};