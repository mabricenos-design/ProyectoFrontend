import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { boletaService } from '../services/boletaService';
import { pagoService } from '../services/pagoService';
import { envioService } from '../services/envioService';
import { cuponService } from '../services/cuponService';
import { extraerMensajeError } from '../services/api';

const COSTO_ENVIO_DEFAULT = 3500;

const REGIONES_CHILE = [
  'Región Metropolitana',
  'Región de Valparaíso',
  "Región de O'Higgins",
  'Región de Arica y Parinacota',
  'Región de Tarapacá',
  'Región de Antofagasta',
  'Región de Atacama',
  'Región de Coquimbo',
  'Región del Maule',
  'Región de Ñuble',
  'Región del Biobío',
  'Región de La Araucanía',
  'Región de Los Ríos',
  'Región de Los Lagos',
  'Región de Aysén',
  'Región de Magallanes',
];

export const Cart = () => {
  const navigate = useNavigate();
  const { carrito, actualizarCantidad, eliminarDelCarrito, vaciarCarrito } = useCart();
  const { estaAutenticado, rol } = useAuth();

  // Datos de despacho (Microservicio Envíos - 8085)
  const [region, setRegion] = useState('Región Metropolitana');
  const [comuna, setComuna] = useState('');
  const [direccion, setDireccion] = useState('');
  const [tipoDespacho, setTipoDespacho] = useState('ESTANDAR');
  const [cotizacion, setCotizacion] = useState({
    costo: COSTO_ENVIO_DEFAULT,
    diasEstimados: 2,
    fechaEstimada: null,
  });
  const [cotizando, setCotizando] = useState(false);

  // Cupón de descuento (Microservicio Cupones - 8091)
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

  const [metodoPago, setMetodoPago] = useState('TARJETA_CREDITO');
  const [tarjetasGuardadas, setTarjetasGuardadas] = useState([]);
  const [tarjetaSeleccionadaId, setTarjetaSeleccionadaId] = useState('NUEVA');

  // Formulario nueva tarjeta
  const [numeroTarjeta, setNumeroTarjeta] = useState('');
  const [titular, setTitular] = useState('');
  const [fechaExpiracion, setFechaExpiracion] = useState('');
  const [cvv, setCvv] = useState('');
  const [guardarTarjeta, setGuardarTarjeta] = useState(false);

  const [procesando, setProcesando] = useState(false);
  const [errorCompra, setErrorCompra] = useState('');

  const cargarTarjetasGuardadas = useCallback(async () => {
    if (!estaAutenticado) return;
    try {
      const lista = await pagoService.listarTarjetas();
      const validas = Array.isArray(lista) ? lista : [];
      setTarjetasGuardadas(validas);
      if (validas.length > 0) {
        setTarjetaSeleccionadaId(String(validas[0].id));
        setMetodoPago(validas[0].tipoTarjeta);
      }
    } catch {
      setTarjetasGuardadas([]);
    }
  }, [estaAutenticado]);

  useEffect(() => {
    cargarTarjetasGuardadas();
  }, [cargarTarjetasGuardadas]);

  // Cotizar despacho cada vez que cambia región o tipo de despacho
  useEffect(() => {
    if (carrito.length === 0) return;
    let activo = true;

    const consultarCotizacion = async () => {
      try {
        setCotizando(true);
        const resp = await envioService.cotizar({
          region,
          comuna: comuna.trim() || 'Santiago',
          tipoDespacho,
        });
        if (activo && resp) {
          setCotizacion({
            costo: resp.costo ?? COSTO_ENVIO_DEFAULT,
            diasEstimados: resp.diasEstimados ?? 2,
            fechaEstimada: resp.fechaEstimada || null,
          });
        }
      } catch {
        if (activo) {
          const r = region.toLowerCase();
          let base = r.includes('metropolitana')
            ? 3500
            : r.includes('valparaíso') || r.includes("o'higgins")
            ? 4500
            : 6500;
          if (tipoDespacho === 'EXPRESS') base += 2500;
          setCotizacion((prev) => ({ ...prev, costo: base }));
        }
      } finally {
        if (activo) setCotizando(false);
      }
    };

    consultarCotizacion();
    return () => {
      activo = false;
    };
  }, [region, tipoDespacho, carrito.length]);

  const subtotal = carrito.reduce((acc, item) => acc + item.precio * item.cantidad, 0);
  const envio = carrito.length > 0 ? cotizacion.costo : 0;
  const descuentoBruto = cuponAplicado
    ? Number(cuponAplicado.montoDescuento ?? cuponAplicado.descuento ?? 0)
    : 0;
  const descuento = Math.min(subtotal, Math.max(0, descuentoBruto));
  const total = Math.max(0, subtotal - descuento) + envio;

  const handleAplicarCupon = async (e) => {
    e.preventDefault();
    const codigoLimpio = codigoCupon.trim().toUpperCase();
    if (!codigoLimpio) return;

    setErrorCupon('');
    setValidandoCupon(true);
    try {
      const resp = await cuponService.validar(codigoLimpio, subtotal);
      if (resp && resp.valido === false) {
        setCuponAplicado(null);
        sessionStorage.removeItem('cuponAplicado');
        setErrorCupon(resp.mensaje || 'El cupón no es válido para esta compra.');
        return;
      }
      const datosCupon = {
        ...resp,
        codigo: resp?.codigo || codigoLimpio,
      };
      setCuponAplicado(datosCupon);
      setCodigoCupon(datosCupon.codigo);
      sessionStorage.setItem('cuponAplicado', JSON.stringify(datosCupon));
    } catch (err) {
      setCuponAplicado(null);
      sessionStorage.removeItem('cuponAplicado');
      setErrorCupon(
        extraerMensajeError(err, 'Cupón inválido, expirado o no cumple el monto mínimo.')
      );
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

  const esPagoConTarjeta = metodoPago === 'TARJETA_CREDITO' || metodoPago === 'TARJETA_DEBITO';
  const tarjetasDelTipo = tarjetasGuardadas.filter((t) => t.tipoTarjeta === metodoPago);
  const tarjetaGuardadaActiva =
    tarjetaSeleccionadaId !== 'NUEVA'
      ? tarjetasGuardadas.find((t) => String(t.id) === String(tarjetaSeleccionadaId)) || null
      : null;

  const handleCambiarMetodo = (nuevoMetodo) => {
    setMetodoPago(nuevoMetodo);
    setCvv('');
    setErrorCompra('');
    const coincidencias = tarjetasGuardadas.filter((t) => t.tipoTarjeta === nuevoMetodo);
    if (coincidencias.length > 0) {
      setTarjetaSeleccionadaId(String(coincidencias[0].id));
    } else {
      setTarjetaSeleccionadaId('NUEVA');
    }
  };

  const formatearNumeroTarjeta = (valor) => {
    const soloDigitos = valor.replace(/\D/g, '').slice(0, 16);
    return soloDigitos.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatearExpiracion = (valor) => {
    const soloDigitos = valor.replace(/\D/g, '').slice(0, 4);
    if (soloDigitos.length >= 3) {
      return `${soloDigitos.slice(0, 2)}/${soloDigitos.slice(2)}`;
    }
    return soloDigitos;
  };

  const handleEliminarTarjetaGuardada = async (idTarjeta) => {
    try {
      await pagoService.eliminarTarjeta(idTarjeta);
      const restantes = tarjetasGuardadas.filter((t) => t.id !== idTarjeta);
      setTarjetasGuardadas(restantes);
      setTarjetaSeleccionadaId('NUEVA');
      setCvv('');
    } catch (err) {
      setErrorCompra(extraerMensajeError(err, 'No se pudo eliminar la tarjeta guardada.'));
    }
  };

  const handleConfirmarCompra = async () => {
    setErrorCompra('');

    if (!estaAutenticado) {
      navigate('/login', { state: { from: { pathname: '/carrito' } } });
      return;
    }

    if (carrito.length === 0) return;

    if (!comuna.trim()) {
      setErrorCompra('Ingresa la comuna de entrega para registrar el despacho.');
      return;
    }

    if (!direccion.trim()) {
      setErrorCompra('Ingresa la dirección de entrega para registrar el despacho.');
      return;
    }

    let ultimos4 = null;
    const cvvLimpio = cvv.replace(/\D/g, '');

    if (esPagoConTarjeta) {
      if (tarjetaGuardadaActiva) {
        if (cvvLimpio.length !== 3) {
          setErrorCompra('Ingresa los 3 dígitos del reverso de tu tarjeta (CVV) para confirmar el pago.');
          return;
        }
        ultimos4 = tarjetaGuardadaActiva.ultimosDigitos;
      } else {
        const numLimpio = numeroTarjeta.replace(/\D/g, '');
        if (numLimpio.length < 13 || numLimpio.length > 16) {
          setErrorCompra('Ingresa un número de tarjeta válido (13 a 16 dígitos).');
          return;
        }
        if (!titular.trim()) {
          setErrorCompra('Ingresa el nombre del titular de la tarjeta.');
          return;
        }
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(fechaExpiracion)) {
          setErrorCompra('Ingresa una fecha de expiración válida en formato MM/AA.');
          return;
        }
        if (cvvLimpio.length !== 3) {
          setErrorCompra('Ingresa el código de seguridad (CVV) de 3 dígitos.');
          return;
        }
        ultimos4 = numLimpio.slice(-4);
      }
    }

    try {
      setProcesando(true);

      const boletaCreada = await boletaService.crear(carrito, {
        metodoPago,
        ultimosDigitos: ultimos4,
        cvv: esPagoConTarjeta ? cvvLimpio : null,
        forzarRechazo: false,
        envio,
        descuento,
        codigoCupon: cuponAplicado?.codigo || null,
        direccion: direccion.trim(),
        comuna: comuna.trim(),
        region,
        tipoDespacho,
      });

      // Registrar uso del cupón en microservicio-cupones (8091)
      if (cuponAplicado?.codigo) {
        try {
          await cuponService.canjear(cuponAplicado.codigo, subtotal);
        } catch {
          // La boleta ya fue aprobada; no bloqueamos la orden si falla el registro del uso
        }
        sessionStorage.removeItem('cuponAplicado');
        setCuponAplicado(null);
      }

      // Registrar despacho en microservicio-envios (8085)
      try {
        await envioService.crear({
          boletaId: boletaCreada.id,
          direccion: direccion.trim(),
          comuna: comuna.trim(),
          region,
          tipoDespacho,
        });
      } catch {
        // La boleta ya fue pagada; si falla el registro del envío no bloqueamos la orden
      }

      // Si el usuario marcó "Guardar tarjeta en mi cuenta", guardarla tras aprobar el pago
      if (esPagoConTarjeta && !tarjetaGuardadaActiva && guardarTarjeta) {
        try {
          await pagoService.guardarTarjeta({
            tipoTarjeta: metodoPago,
            numeroTarjeta: numeroTarjeta.replace(/\D/g, ''),
            titular: titular.trim(),
            fechaExpiracion,
          });
        } catch {
          // La compra ya fue aprobada; si falla el guardado no bloqueamos la boleta
        }
      }

      vaciarCarrito();
      navigate(`/ordenes/${boletaCreada.id}`);
    } catch (err) {
      setErrorCompra(
        extraerMensajeError(err, 'No se pudo procesar el pago ni generar la orden.')
      );
    } finally {
      setProcesando(false);
    }
  };

  if (carrito.length === 0) {
    return (
      <main className="container my-5">
        <div className="card border-0 shadow-sm p-5 text-center">
          <h3 className="fw-bold mb-2">Tu carrito está vacío</h3>
          <p className="text-muted mb-4">
            Explora el catálogo de ModaExpress y selecciona tu talla y color preferidos.
          </p>
          <div>
            <Link to="/productos" className="btn btn-dark fw-bold px-4 py-2">
              Ir al catálogo
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="container my-5">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold mb-0">Carrito de Compras</h2>
        <button
          type="button"
          className="btn btn-outline-danger btn-sm fw-bold"
          onClick={() => {
            handleQuitarCupon();
            vaciarCarrito();
          }}
          disabled={procesando}
        >
          Vaciar carrito
        </button>
      </div>

      {errorCompra && (
        <div className="alert alert-danger shadow-sm" role="alert">
          <strong>Error en la compra:</strong> {errorCompra}
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-7">
          <div className="card border-0 shadow-sm p-3">
            {carrito.map((item) => {
              const colorItem = item.color || 'UNICO';
              return (
                <div
                  key={`${item.productoId}-${item.talla}-${colorItem}`}
                  className="d-flex align-items-center justify-content-between flex-wrap gap-3 py-3 border-bottom"
                >
                  <div className="d-flex align-items-center gap-3">
                    <img
                      src={item.imagen}
                      alt={item.nombre}
                      className="rounded border"
                      style={{ width: '72px', height: '72px', objectFit: 'cover' }}
                    />
                    <div>
                      <h6 className="fw-bold mb-1">{item.nombre}</h6>
                      <p className="mb-1 text-muted small">
                        Código: <strong>{item.productoId}</strong> | Talla:{' '}
                        <strong>{item.talla}</strong> | Color: <strong>{colorItem}</strong>
                      </p>
                      <span className="text-dark fw-bold">
                        ${item.precio.toLocaleString('es-CL')} c/u
                      </span>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2">
                    <div className="input-group input-group-sm" style={{ width: '110px' }}>
                      <button
                        type="button"
                        className="btn btn-outline-secondary fw-bold"
                        disabled={procesando || item.cantidad <= 1}
                        onClick={() =>
                          actualizarCantidad &&
                          actualizarCantidad(item.productoId, item.talla, item.cantidad - 1, colorItem)
                        }
                      >
                        -
                      </button>
                      <span className="input-group-text bg-white fw-bold">{item.cantidad}</span>
                      <button
                        type="button"
                        className="btn btn-outline-secondary fw-bold"
                        disabled={procesando}
                        onClick={() =>
                          actualizarCantidad &&
                          actualizarCantidad(item.productoId, item.talla, item.cantidad + 1, colorItem)
                        }
                      >
                        +
                      </button>
                    </div>

                    <div className="text-end" style={{ minWidth: '95px' }}>
                      <strong>${(item.precio * item.cantidad).toLocaleString('es-CL')}</strong>
                    </div>

                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      disabled={procesando}
                      onClick={() =>
                        eliminarDelCarrito &&
                        eliminarDelCarrito(item.productoId, item.talla, colorItem)
                      }
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="col-lg-5">
          {/* Tarjeta de Datos de Despacho */}
          <div className="card border-0 shadow-sm p-4 mb-4">
            <h5 className="fw-bold border-bottom pb-2 mb-3">Datos de Despacho</h5>

            <div className="row g-2 mb-2">
              <div className="col-md-6">
                <label htmlFor="selectRegion" className="form-label fw-bold small">
                  Región
                </label>
                <select
                  id="selectRegion"
                  className="form-select form-select-sm"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  disabled={procesando}
                >
                  {REGIONES_CHILE.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-6">
                <label htmlFor="inputComuna" className="form-label fw-bold small">
                  Comuna
                </label>
                <input
                  id="inputComuna"
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Ej: Santiago, Providencia"
                  value={comuna}
                  onChange={(e) => setComuna(e.target.value)}
                  disabled={procesando}
                />
              </div>
            </div>

            <div className="mb-2">
              <label htmlFor="inputDireccion" className="form-label fw-bold small">
                Dirección de entrega
              </label>
              <input
                id="inputDireccion"
                type="text"
                className="form-control form-control-sm"
                placeholder="Calle, número, depto / oficina"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                disabled={procesando}
              />
            </div>

            <div>
              <label htmlFor="selectTipoDespacho" className="form-label fw-bold small">
                Tipo de despacho
              </label>
              <select
                id="selectTipoDespacho"
                className="form-select form-select-sm"
                value={tipoDespacho}
                onChange={(e) => setTipoDespacho(e.target.value)}
                disabled={procesando}
              >
                <option value="ESTANDAR">
                  Despacho Estándar ({cotizacion.diasEstimados} días hábiles aprox.)
                </option>
                <option value="EXPRESS">Despacho Express (+ $2.500 · entrega prioritaria)</option>
              </select>
              {cotizacion.fechaEstimada && (
                <div className="text-muted small mt-1">
                  Entrega estimada:{' '}
                  <strong>
                    {new Date(`${cotizacion.fechaEstimada}T12:00:00`).toLocaleDateString('es-CL')}
                  </strong>
                </div>
              )}
            </div>
          </div>

          <div className="card border-0 shadow-sm p-4">
            <h5 className="fw-bold border-bottom pb-2 mb-3">Resumen y Datos Bancarios</h5>

            {/* Caja para aplicar cupón de descuento */}
            <form onSubmit={handleAplicarCupon} className="mb-3">
              <label htmlFor="inputCodigoCupon" className="form-label fw-bold small">
                ¿Tienes un cupón de descuento?
              </label>
              <div className="input-group input-group-sm">
                <input
                  id="inputCodigoCupon"
                  type="text"
                  className="form-control text-uppercase"
                  placeholder="Ej: MODA10 o BIENVENIDO5000"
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
                    type="submit"
                    className="btn btn-dark fw-bold"
                    disabled={procesando || validandoCupon || !codigoCupon.trim()}
                  >
                    {validandoCupon ? 'Validando...' : 'Aplicar'}
                  </button>
                )}
              </div>
              {errorCupon && <div className="text-danger small mt-1">{errorCupon}</div>}
              {cuponAplicado && (
                <div className="text-success small mt-1">
                  Cupón <strong>{cuponAplicado.codigo}</strong> aplicado correctamente (-$
                  {descuento.toLocaleString('es-CL')}).
                </div>
              )}
            </form>

            <div className="d-flex justify-content-between mb-2">
              <span className="text-muted">Subtotal</span>
              <strong>${subtotal.toLocaleString('es-CL')}</strong>
            </div>

            {descuento > 0 && (
              <div className="d-flex justify-content-between mb-2 text-success">
                <span>Descuento ({cuponAplicado?.codigo})</span>
                <strong>-${descuento.toLocaleString('es-CL')}</strong>
              </div>
            )}

            <div className="d-flex justify-content-between mb-3 border-bottom pb-3">
              <span className="text-muted">
                Envío ({tipoDespacho === 'EXPRESS' ? 'Express' : 'Estándar'})
              </span>
              <strong>
                {cotizando ? 'Cotizando...' : `$${envio.toLocaleString('es-CL')}`}
              </strong>
            </div>
            <div className="d-flex justify-content-between fs-5 mb-4">
              <span className="fw-bold">Total a pagar</span>
              <strong className="text-success">${total.toLocaleString('es-CL')}</strong>
            </div>

            <div className="mb-3">
              <label htmlFor="selectMetodoPago" className="form-label fw-bold small">
                Medio de pago
              </label>
              <select
                id="selectMetodoPago"
                className="form-select"
                value={metodoPago}
                onChange={(e) => handleCambiarMetodo(e.target.value)}
                disabled={procesando}
              >
                <option value="TARJETA_CREDITO">Tarjeta de Crédito</option>
                <option value="TARJETA_DEBITO">Tarjeta de Débito</option>
                <option value="WEBPAY">Webpay Plus</option>
                <option value="TRANSFERENCIA">Transferencia Bancaria</option>
              </select>
            </div>

            {/* FORMULARIO PARA TARJETA DE CRÉDITO O DÉBITO */}
            {esPagoConTarjeta && (
              <div className="border rounded p-3 bg-light mb-3">
                {tarjetasDelTipo.length > 0 && (
                  <div className="mb-3">
                    <label className="form-label fw-bold small">Tarjetas guardadas en tu cuenta</label>
                    <select
                      className="form-select form-select-sm mb-2"
                      value={tarjetaSeleccionadaId}
                      onChange={(e) => {
                        setTarjetaSeleccionadaId(e.target.value);
                        setCvv('');
                      }}
                      disabled={procesando}
                    >
                      {tarjetasDelTipo.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.marca} •••• {t.ultimosDigitos} — {t.titular} (Vence {t.fechaExpiracion})
                        </option>
                      ))}
                      <option value="NUEVA">+ Ingresar otra tarjeta</option>
                    </select>
                  </div>
                )}

                {tarjetaGuardadaActiva ? (
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="small text-muted">
                        Tarjeta: <strong>{tarjetaGuardadaActiva.marca} •••• {tarjetaGuardadaActiva.ultimosDigitos}</strong>
                      </span>
                      <button
                        type="button"
                        className="btn btn-link btn-sm text-danger p-0 text-decoration-none"
                        onClick={() => handleEliminarTarjetaGuardada(tarjetaGuardadaActiva.id)}
                        disabled={procesando}
                      >
                        Eliminar tarjeta
                      </button>
                    </div>

                    <div className="mb-1">
                      <label htmlFor="inputCvvGuardada" className="form-label fw-bold small">
                        Código de seguridad (CVV - 3 dígitos del reverso)
                      </label>
                      <input
                        id="inputCvvGuardada"
                        type="password"
                        maxLength="3"
                        inputMode="numeric"
                        className="form-control"
                        style={{ maxWidth: '140px' }}
                        placeholder="123"
                        value={cvv}
                        onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 3))}
                        disabled={procesando}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mb-2">
                      <label htmlFor="inputNumeroTarjeta" className="form-label fw-bold small">
                        Número de tarjeta
                      </label>
                      <input
                        id="inputNumeroTarjeta"
                        type="text"
                        inputMode="numeric"
                        className="form-control form-control-sm"
                        placeholder="XXXX XXXX XXXX XXXX"
                        value={numeroTarjeta}
                        onChange={(e) => setNumeroTarjeta(formatearNumeroTarjeta(e.target.value))}
                        disabled={procesando}
                      />
                    </div>

                    <div className="mb-2">
                      <label htmlFor="inputTitular" className="form-label fw-bold small">
                        Nombre del titular
                      </label>
                      <input
                        id="inputTitular"
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Como aparece en la tarjeta"
                        value={titular}
                        onChange={(e) => setTitular(e.target.value)}
                        disabled={procesando}
                      />
                    </div>

                    <div className="row g-2 mb-2">
                      <div className="col-6">
                        <label htmlFor="inputExpiracion" className="form-label fw-bold small">
                          Expiración (MM/AA)
                        </label>
                        <input
                          id="inputExpiracion"
                          type="text"
                          inputMode="numeric"
                          className="form-control form-control-sm"
                          placeholder="08/29"
                          value={fechaExpiracion}
                          onChange={(e) => setFechaExpiracion(formatearExpiracion(e.target.value))}
                          disabled={procesando}
                        />
                      </div>
                      <div className="col-6">
                        <label htmlFor="inputCvvNueva" className="form-label fw-bold small">
                          CVV (3 dígitos)
                        </label>
                        <input
                          id="inputCvvNueva"
                          type="password"
                          maxLength="3"
                          inputMode="numeric"
                          className="form-control form-control-sm"
                          placeholder="123"
                          value={cvv}
                          onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 3))}
                          disabled={procesando}
                        />
                      </div>
                    </div>

                    <div className="form-check mt-2">
                      <input
                        id="checkGuardarTarjeta"
                        type="checkbox"
                        className="form-check-input"
                        checked={guardarTarjeta}
                        onChange={(e) => setGuardarTarjeta(e.target.checked)}
                        disabled={procesando}
                      />
                      <label htmlFor="checkGuardarTarjeta" className="form-check-label small">
                        Guardar esta tarjeta en mi cuenta (la próxima vez solo te pediremos el CVV de 3 dígitos)
                      </label>
                    </div>
                  </>
                )}
              </div>
            )}

            {metodoPago === 'TRANSFERENCIA' && (
              <div className="alert alert-secondary small mb-3">
                <strong>Datos para Transferencia Bancaria:</strong>
                <br />
                Banco Estado · Cuenta Corriente N° 12345678-9
                <br />
                RUT: 76.543.210-K · ModaExpress SpA
                <br />
                Correo: pagos@modaexpress.cl
              </div>
            )}

            {rol === 'VENDEDOR' ? (
              <div className="alert alert-info small mb-0">
                El perfil <strong>VENDEDOR</strong> no puede realizar compras.
              </div>
            ) : (
              <div className="d-grid gap-2">
                <button
                  type="button"
                  className="btn btn-dark fw-bold py-2"
                  onClick={handleConfirmarCompra}
                  disabled={procesando}
                >
                  {procesando ? 'Procesando pago...' : 'Pagar y Confirmar Compra'}
                </button>
                <Link to="/productos" className="btn btn-outline-secondary btn-sm">
                  Seguir comprando
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};