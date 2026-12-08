import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { boletaService } from '../services/boletaService';
import { envioService } from '../services/envioService';
import { cuponService } from '../services/cuponService';
import { extraerMensajeError } from '../services/api';

export const Checkout = () => {
  const navigate = useNavigate();
  const { carrito, vaciarCarrito, subtotal, envio } = useCart();
  const { usuario } = useAuth();

  const [region, setRegion] = useState('Región Metropolitana');
  const [comuna, setComuna] = useState('');
  const [direccion, setDireccion] = useState('');
  const [tipoDespacho, setTipoDespacho] = useState('ESTANDAR');

  // Cupón de descuento
  const [codigoCupon, setCodigoCupon] = useState('');
  const [cuponAplicado, setCuponAplicado] = useState(() => {
    try {
      const guardado = sessionStorage.getItem('cuponAplicado');
      return guardado ? JSON.parse(guardado) : null;
    } catch {
      return null;
    }
  });
  const [errorCupon, setErrorCupon] = useState('');
  const [validandoCupon, setValidandoCupon] = useState(false);

  const [titular, setTitular] = useState(usuario ? usuario.nombre : '');
  const [numeroTarjeta, setNumeroTarjeta] = useState('');
  const [vencimiento, setVencimiento] = useState('');
  const [cvv, setCvv] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [errorPago, setErrorPago] = useState('');

  const descuentoBruto = cuponAplicado
    ? Number(cuponAplicado.montoDescuento ?? cuponAplicado.descuento ?? 0)
    : 0;
  const descuento = Math.min(subtotal, Math.max(0, descuentoBruto));
  const totalFinal = Math.max(0, subtotal - descuento) + envio;

  const handleAplicarCupon = async () => {
    const codigoLimpio = codigoCupon.trim().toUpperCase();
    if (!codigoLimpio) return;

    setErrorCupon('');
    setValidandoCupon(true);
    try {
      const resp = await cuponService.validar(codigoLimpio, subtotal);
      if (resp && resp.valido === false) {
        setCuponAplicado(null);
        sessionStorage.removeItem('cuponAplicado');
        setErrorCupon(resp.mensaje || 'El cupón no es válido.');
        return;
      }
      const datosCupon = { ...resp, codigo: resp?.codigo || codigoLimpio };
      setCuponAplicado(datosCupon);
      setCodigoCupon(datosCupon.codigo);
      sessionStorage.setItem('cuponAplicado', JSON.stringify(datosCupon));
    } catch (err) {
      setCuponAplicado(null);
      sessionStorage.removeItem('cuponAplicado');
      setErrorCupon(extraerMensajeError(err, 'Cupón inválido o no cumple el monto mínimo.'));
    } finally {
      setValidandoCupon(false);
    }
  };

  const handleQuitarCupon = () => {
    setCuponAplicado(null);
    setCodigoCupon('');
    setErrorCupon('');
    sessionStorage.removeItem('cuponAplicado');
  };

  const handlePago = async (e) => {
    e.preventDefault();
    setErrorPago('');

    if (carrito.length === 0) {
      setErrorPago('No tienes productos en el carrito.');
      return;
    }

    try {
      setProcesando(true);
      const boletaGenerada = await boletaService.crear(carrito, {
        envio,
        descuento,
        codigoCupon: cuponAplicado?.codigo || null,
      });

      if (cuponAplicado?.codigo) {
        try {
          await cuponService.canjear(cuponAplicado.codigo, subtotal);
        } catch {
          // No bloqueamos la orden si falla el registro del uso del cupón
        }
        sessionStorage.removeItem('cuponAplicado');
        setCuponAplicado(null);
      }

      try {
        await envioService.crear({
          boletaId: boletaGenerada.id,
          direccion: direccion.trim(),
          comuna: comuna.trim(),
          region,
          tipoDespacho,
        });
      } catch {
        // No bloqueamos la orden si el envío queda pendiente de reintento
      }

      vaciarCarrito();
      navigate('/estado-pedido', {
        state: {
          mensajeExito: `¡Compra realizada con éxito! Boleta N° ${boletaGenerada.id} registrada.`,
          boletaSeleccionadaId: boletaGenerada.id,
        },
      });
    } catch (err) {
      setErrorPago(
        extraerMensajeError(
          err,
          'No se pudo procesar la compra. Verifica el stock disponible e inténtalo nuevamente.'
        )
      );
    } finally {
      setProcesando(false);
    }
  };

  return (
    <main className="container my-5" style={{ maxWidth: '580px' }}>
      <div className="card shadow-sm border p-4 bg-white">
        <div className="text-center mb-4">
          <div className="fs-1">💳</div>
          <span className="text-warning fw-bold text-uppercase small">MODAEXPRESS</span>
          <h2 className="fw-bold">Datos de Despacho y Pago</h2>
          <p className="text-muted small mb-0">
            Total a pagar:{' '}
            <strong className="text-dark">${totalFinal.toLocaleString('es-CL')}</strong>{' '}
            (Subtotal ${subtotal.toLocaleString('es-CL')}
            {descuento > 0 ? ` - Descuento $${descuento.toLocaleString('es-CL')}` : ''} + Envío $
            {envio.toLocaleString('es-CL')})
          </p>
        </div>

        {errorPago && (
          <div className="alert alert-danger" role="alert">
            {errorPago}
          </div>
        )}

        <form onSubmit={handlePago}>
          <div className="mb-3">
            <label className="form-label fw-bold small" htmlFor="cuponCheckout">
              Cupón de descuento
            </label>
            <div className="input-group input-group-sm">
              <input
                id="cuponCheckout"
                type="text"
                className="form-control text-uppercase"
                placeholder="Ej: MODA10"
                value={cuponAplicado ? cuponAplicado.codigo : codigoCupon}
                onChange={(e) => setCodigoCupon(e.target.value.toUpperCase())}
                disabled={procesando || validandoCupon || Boolean(cuponAplicado)}
              />
              {cuponAplicado ? (
                <button
                  type="button"
                  className="btn btn-outline-danger fw-bold"
                  onClick={handleQuitarCupon}
                  disabled={procesando}
                >
                  Quitar
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-dark fw-bold"
                  onClick={handleAplicarCupon}
                  disabled={procesando || validandoCupon || !codigoCupon.trim()}
                >
                  {validandoCupon ? 'Validando...' : 'Aplicar'}
                </button>
              )}
            </div>
            {errorCupon && <div className="text-danger small mt-1">{errorCupon}</div>}
            {cuponAplicado && (
              <div className="text-success small mt-1">
                Cupón <strong>{cuponAplicado.codigo}</strong> aplicado (-$
                {descuento.toLocaleString('es-CL')})
              </div>
            )}
          </div>

          <div className="row g-2 mb-3">
            <div className="col-6">
              <label className="form-label fw-bold" htmlFor="regionCheckout">
                Región
              </label>
              <select
                id="regionCheckout"
                className="form-select"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              >
                <option value="Región Metropolitana">Región Metropolitana</option>
                <option value="Región de Valparaíso">Región de Valparaíso</option>
                <option value="Región de O'Higgins">Región de O'Higgins</option>
                <option value="Otra Región">Otra Región</option>
              </select>
            </div>
            <div className="col-6">
              <label className="form-label fw-bold" htmlFor="comunaCheckout">
                Comuna
              </label>
              <input
                id="comunaCheckout"
                type="text"
                className="form-control"
                placeholder="Ej: Santiago"
                value={comuna}
                onChange={(e) => setComuna(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="row g-2 mb-3">
            <div className="col-8">
              <label className="form-label fw-bold" htmlFor="direccionCheckout">
                Dirección
              </label>
              <input
                id="direccionCheckout"
                type="text"
                className="form-control"
                placeholder="Calle y número"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                required
              />
            </div>
            <div className="col-4">
              <label className="form-label fw-bold" htmlFor="tipoDespachoCheckout">
                Despacho
              </label>
              <select
                id="tipoDespachoCheckout"
                className="form-select"
                value={tipoDespacho}
                onChange={(e) => setTipoDespacho(e.target.value)}
              >
                <option value="ESTANDAR">Estándar</option>
                <option value="EXPRESS">Express</option>
              </select>
            </div>
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold" htmlFor="titularTarjeta">
              Nombre en la tarjeta
            </label>
            <input
              id="titularTarjeta"
              type="text"
              className="form-control"
              value={titular}
              onChange={(e) => setTitular(e.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-bold" htmlFor="numeroTarjeta">
              Número de tarjeta
            </label>
            <input
              id="numeroTarjeta"
              type="text"
              className="form-control"
              placeholder="1234 5678 9012 3456"
              maxLength="19"
              value={numeroTarjeta}
              onChange={(e) => setNumeroTarjeta(e.target.value)}
              required
            />
          </div>

          <div className="row g-3 mb-4">
            <div className="col-6">
              <label className="form-label fw-bold" htmlFor="vencimientoTarjeta">
                Vencimiento
              </label>
              <input
                id="vencimientoTarjeta"
                type="text"
                className="form-control"
                placeholder="MM/AA"
                maxLength="5"
                value={vencimiento}
                onChange={(e) => setVencimiento(e.target.value)}
                required
              />
            </div>
            <div className="col-6">
              <label className="form-label fw-bold" htmlFor="cvvTarjeta">
                CVV
              </label>
              <input
                id="cvvTarjeta"
                type="password"
                className="form-control"
                placeholder="123"
                maxLength="3"
                value={cvv}
                onChange={(e) => setCvv(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-dark w-100 py-2 fw-bold"
            disabled={procesando || carrito.length === 0}
          >
            {procesando ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" />
                Procesando compra...
              </>
            ) : (
              'Confirmar y Pagar'
            )}
          </button>
        </form>

        <div className="text-center mt-3">
          <Link to="/carrito" className="text-muted text-decoration-none small">
            ← Volver al carrito
          </Link>
        </div>
      </div>
    </main>
  );
};