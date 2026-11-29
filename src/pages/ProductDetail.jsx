import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { productoService } from '../services/productoService';
import { extraerMensajeError } from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { agregarAlCarrito } = useCart();
  const { estaAutenticado, rol } = useAuth();

  const [producto, setProducto] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [mensajeAlerta, setMensajeAlerta] = useState('');

  const [talla, setTalla] = useState('M');
  const [cantidad, setCantidad] = useState(1);

  useEffect(() => {
    let activo = true;

    const cargarProducto = async () => {
      try {
        setCargando(true);
        const data = await productoService.buscarPorId(id);
        if (activo) {
          setProducto(data);
          setErrorCarga('');
        }
      } catch (err) {
        if (activo) {
          setErrorCarga(extraerMensajeError(err, 'No se pudo cargar el detalle del producto.'));
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarProducto();
    return () => {
      activo = false;
    };
  }, [id]);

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

    const exito = agregarAlCarrito(producto, cantNum, talla);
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
              <span className="text-warning fw-bold">
                Stock disponible: {producto.stock} unidades
              </span>
            </div>

            <p className="text-secondary">{producto.descripcion}</p>

            {mensajeAlerta && (
              <div className="alert alert-warning py-2" role="alert">
                {mensajeAlerta}
              </div>
            )}

            {/* El rol VENDEDOR solo visualiza el detalle, no puede comprar */}
            {esVendedor ? (
              <div className="alert alert-info mt-3" role="alert">
                Modo consulta (<strong>VENDEDOR</strong>): las opciones de compra están deshabilitadas para este perfil.
              </div>
            ) : (
              <>
                <div className="row g-3 my-3">
                  <div className="col-6">
                    <label className="form-label fw-bold" htmlFor="selectTalla">
                      Talla:
                    </label>
                    <select
                      id="selectTalla"
                      className="form-select"
                      value={talla}
                      onChange={(e) => setTalla(e.target.value)}
                    >
                      <option value="S">S - Pequeño</option>
                      <option value="M">M - Mediano</option>
                      <option value="L">L - Grande</option>
                      <option value="XL">XL - Extra Grande</option>
                    </select>
                  </div>

                  <div className="col-6">
                    <label className="form-label fw-bold" htmlFor="inputCantidad">
                      Cantidad:
                    </label>
                    <input
                      id="inputCantidad"
                      type="number"
                      className="form-control"
                      value={cantidad}
                      min="1"
                      max={producto.stock}
                      disabled={producto.stock === 0}
                      onChange={(e) => setCantidad(e.target.value)}
                    />
                  </div>
                </div>

                <div className="d-grid gap-2 mb-2">
                  <button
                    type="button"
                    className="btn btn-dark py-2 fw-bold"
                    onClick={handleAgregar}
                    disabled={producto.stock === 0}
                  >
                    {producto.stock > 0 ? 'Agregar al carrito' : 'Sin Stock'}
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