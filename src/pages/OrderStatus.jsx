import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { boletaService } from '../services/boletaService';
import { extraerMensajeError } from '../services/api';

const BADGE_ESTADO = {
  PENDIENTE: 'bg-warning text-dark',
  PAGADA: 'bg-success text-white',
  ENVIADA: 'bg-info text-dark',
  ENTREGADA: 'bg-primary text-white',
  CANCELADA: 'bg-danger text-white',
  DEVUELTA: 'bg-warning text-dark',
};

export const OrderStatus = () => {
  const location = useLocation();
  const [boletas, setBoletas] = useState([]);
  const [boletaActivaId, setBoletaActivaId] = useState(
    location.state?.boletaSeleccionadaId || null
  );
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const mensajeExito = location.state?.mensajeExito || '';

  useEffect(() => {
    let activo = true;

    const cargarMisBoletas = async () => {
      try {
        setCargando(true);
        const data = await boletaService.listarMisBoletas();
        if (activo) {
          setBoletas(data);
          if (data.length > 0) {
            setBoletaActivaId((prev) => prev || data[0].id);
          }
          setError('');
        }
      } catch (err) {
        if (activo) {
          setError(extraerMensajeError(err, 'No se pudo cargar el historial de pedidos.'));
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarMisBoletas();
    return () => {
      activo = false;
    };
  }, []);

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

  const pedido = boletas.find((b) => b.id === boletaActivaId) || boletas[0];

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
            onChange={(e) => setBoletaActivaId(Number(e.target.value))}
          >
            {boletas.map((b) => (
              <option key={b.id} value={b.id}>
                Boleta #{b.id} — {new Date(b.fecha).toLocaleDateString('es-CL')} (${b.total.toLocaleString('es-CL')})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card p-4 shadow-sm border-0 mb-3 bg-light">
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
              <strong>Estado:</strong>{' '}
              <span className={`badge ${BADGE_ESTADO[pedido.estado] || 'bg-secondary'}`}>
                {pedido.estado}
              </span>
            </p>
          </div>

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
            <Link to="/productos" className="btn btn-dark w-100 fw-bold">
              Seguir comprando
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
};