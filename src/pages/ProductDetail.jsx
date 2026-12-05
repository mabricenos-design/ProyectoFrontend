import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { productoService } from '../services/productoService';
import { inventarioService } from '../services/inventarioService';
import { extraerMensajeError } from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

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
          setErrorCarga(extraerMensajeError(prodRes.reason, 'No se pudo cargar el detalle del producto.'));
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
    return () => {
      activo = false;
    };
  }, [id]);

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

  return (
    <main className="container my-5">
      <div className="card border-0 shadow p-4">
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
            <span className="badge bg-warning text-dark mb-2">{producto.categoriaNombre}</span>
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
    </main>
  );
};