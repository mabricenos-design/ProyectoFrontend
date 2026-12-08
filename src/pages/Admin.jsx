import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { productoService } from '../services/productoService';
import { categoriaService } from '../services/categoriaService';
import { boletaService } from '../services/boletaService';
import { usuarioService } from '../services/usuarioService';
import { inventarioService } from '../services/inventarioService';
import { pagoService } from '../services/pagoService';
import { resenaService } from '../services/resenaService';
import {
  devolucionService,
  ESTADOS_DEVOLUCION,
  ETIQUETAS_ESTADO_DEVOLUCION,
  MOTIVOS_DEVOLUCION,
} from '../services/devolucionService';
import { extraerMensajeError } from '../services/api';

const PRODUCTO_INICIAL = {
  id: '',
  nombre: '',
  categoriaId: '',
  imagen: '/img/Polera.jpg',
  precio: '',
  stock: '',
  descripcion: '',
};

const USUARIO_INICIAL = {
  nombre: '',
  correo: '',
  password: '',
  rol: 'CLIENTE',
  activo: true,
};

const VARIANTE_INICIAL = {
  productoId: '',
  talla: 'M',
  color: 'UNICO',
  stockInicial: 10,
  stockMinimo: 5,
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

export const Admin = () => {
  const [pestanaActiva, setPestanaActiva] = useState('productos');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  // Datos maestros
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [boletas, setBoletas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [alertasInventario, setAlertasInventario] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [resumenPagos, setResumenPagos] = useState(null);
  const [devoluciones, setDevoluciones] = useState([]);
  const [resenas, setResenas] = useState([]);

  // Estado formulario Productos
  const [formProducto, setFormProducto] = useState(PRODUCTO_INICIAL);
  const [editandoProducto, setEditandoProducto] = useState(false);
  const [confirmarBorrarProductoId, setConfirmarBorrarProductoId] = useState(null);

  // Estado formulario Categorías
  const [nombreCategoria, setNombreCategoria] = useState('');
  const [editandoCategoriaId, setEditandoCategoriaId] = useState(null);
  const [confirmarBorrarCategoriaId, setConfirmarBorrarCategoriaId] = useState(null);

  // Estado formulario Usuarios
  const [formUsuario, setFormUsuario] = useState(USUARIO_INICIAL);
  const [editandoUsuarioId, setEditandoUsuarioId] = useState(null);
  const [confirmarBorrarUsuarioId, setConfirmarBorrarUsuarioId] = useState(null);

  // Estado formulario Inventario (Tallas/Colores)
  const [formVariante, setFormVariante] = useState(VARIANTE_INICIAL);
  const [ajustesCantidad, setAjustesCantidad] = useState({});

  // Estado gestión de Devoluciones
  const [filtroEstadoDevolucion, setFiltroEstadoDevolucion] = useState('TODOS');
  const [rechazandoDevolucionId, setRechazandoDevolucionId] = useState(null);
  const [motivoRechazo, setMotivoRechazo] = useState('');

  // Filtro Reseñas
  const [filtroResena, setFiltroResena] = useState('');

  const mostrarFeedback = (tipo, texto) => {
    setMensaje({ tipo, texto });
  };

  const cargarTodo = useCallback(async () => {
    try {
      setCargando(true);
      const [prodsData, catsData, boletasData, usuariosData] = await Promise.all([
        productoService.listar(),
        categoriaService.listar(),
        boletaService.listarTodas(),
        usuarioService.listar(),
      ]);

      setProductos(prodsData);
      setCategorias(catsData);
      setBoletas(boletasData);
      setUsuarios(usuariosData);

      if (catsData.length > 0) {
        setFormProducto((prev) =>
          prev.categoriaId ? prev : { ...prev, categoriaId: String(catsData[0].id) }
        );
      }

      if (prodsData.length > 0) {
        setFormVariante((prev) =>
          prev.productoId ? prev : { ...prev, productoId: prodsData[0].id }
        );
      }

      // Cargar datos de microservicios Inventario (8083), Pagos (8084), Devoluciones (8086) y Reseñas (8090)
      const [invRes, alertasRes, pagosRes, resumenPagosRes, devolucionesRes, resenasRes] =
        await Promise.allSettled([
          inventarioService.listar(),
          inventarioService.obtenerAlertas(),
          pagoService.listarTodos(),
          pagoService.obtenerResumen(),
          devolucionService.listarTodas(),
          resenaService.listarTodas(),
        ]);

      if (invRes.status === 'fulfilled') {
        setInventario(Array.isArray(invRes.value) ? invRes.value : []);
      }
      if (alertasRes.status === 'fulfilled') {
        setAlertasInventario(Array.isArray(alertasRes.value) ? alertasRes.value : []);
      }
      if (pagosRes.status === 'fulfilled') {
        setPagos(Array.isArray(pagosRes.value) ? pagosRes.value : []);
      }
      if (resumenPagosRes.status === 'fulfilled') {
        setResumenPagos(resumenPagosRes.value);
      }
      if (devolucionesRes.status === 'fulfilled') {
        const rawDev = devolucionesRes.value;
        const listaDev = Array.isArray(rawDev) ? rawDev : rawDev?.content || [];
        setDevoluciones(listaDev);
      }
      if (resenasRes.status === 'fulfilled') {
        setResenas(Array.isArray(resenasRes.value) ? resenasRes.value : []);
      }
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'Error al cargar los datos del panel.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  // ==================== HANDLERS RESEÑAS ====================
  const handleToggleVisibilidadResena = async (resena) => {
    setMensaje({ tipo: '', texto: '' });
    try {
      setGuardando(true);
      await resenaService.cambiarVisibilidad(resena.id, !resena.visible);
      mostrarFeedback(
        'success',
        `Reseña #${resena.id} ${!resena.visible ? 'publicada nuevamente' : 'ocultada del catálogo'}.`
      );
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo cambiar la visibilidad de la reseña.'));
    } finally {
      setGuardando(false);
    }
  };

  // ==================== HANDLERS DEVOLUCIONES ====================
  const handleAprobarDevolucion = async (devolucion) => {
    setMensaje({ tipo: '', texto: '' });
    try {
      setGuardando(true);
      await devolucionService.aprobarSolicitud(
        devolucion,
        'Solicitud de devolución aprobada por administrador'
      );
      mostrarFeedback(
        'success',
        `Devolución #${devolucion.id} (Boleta #${devolucion.pedidoId}) aprobada correctamente.`
      );
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo aprobar la devolución.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleConfirmarRechazoDevolucion = async (devolucion) => {
    setMensaje({ tipo: '', texto: '' });
    if (!motivoRechazo.trim()) {
      mostrarFeedback('warning', 'Debes escribir el motivo del rechazo para el cliente.');
      return;
    }

    try {
      setGuardando(true);
      await devolucionService.rechazarSolicitud(devolucion, motivoRechazo);
      setRechazandoDevolucionId(null);
      setMotivoRechazo('');
      mostrarFeedback(
        'info',
        `Devolución #${devolucion.id} (Boleta #${devolucion.pedidoId}) rechazada.`
      );
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo rechazar la devolución.'));
    } finally {
      setGuardando(false);
    }
  };

  // ==================== HANDLERS PRODUCTOS ====================
  const handleGuardarProducto = async (e) => {
    e.preventDefault();
    setMensaje({ tipo: '', texto: '' });

    if (!formProducto.id.trim() || !formProducto.nombre.trim() || !formProducto.categoriaId) {
      mostrarFeedback('warning', 'Código, nombre y categoría son obligatorios.');
      return;
    }

    const payload = {
      nombre: formProducto.nombre.trim(),
      categoriaId: Number(formProducto.categoriaId),
      imagen: formProducto.imagen.trim(),
      precio: Number(formProducto.precio),
      stock: Number(formProducto.stock),
      descripcion: formProducto.descripcion.trim(),
    };

    try {
      setGuardando(true);
      if (editandoProducto) {
        await productoService.actualizar(formProducto.id, payload);
        mostrarFeedback('success', `Producto ${formProducto.id} actualizado correctamente.`);
      } else {
        await productoService.crear({ id: formProducto.id.trim().toUpperCase(), ...payload });
        mostrarFeedback('success', 'Nuevo producto agregado al catálogo.');
      }
      resetearFormProducto();
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo guardar el producto.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleEditarProducto = (prod) => {
    setMensaje({ tipo: '', texto: '' });
    setEditandoProducto(true);
    setFormProducto({
      id: prod.id,
      nombre: prod.nombre,
      categoriaId: String(prod.categoriaId),
      imagen: prod.imagen,
      precio: String(prod.precio),
      stock: String(prod.stock),
      descripcion: prod.descripcion || '',
    });
  };

  const resetearFormProducto = () => {
    setEditandoProducto(false);
    setFormProducto({
      ...PRODUCTO_INICIAL,
      categoriaId: categorias.length > 0 ? String(categorias[0].id) : '',
    });
  };

  const handleEliminarProducto = async (id) => {
    try {
      setGuardando(true);
      await productoService.eliminar(id);
      setConfirmarBorrarProductoId(null);
      mostrarFeedback('success', `Producto ${id} eliminado.`);
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo eliminar el producto.'));
      setConfirmarBorrarProductoId(null);
    } finally {
      setGuardando(false);
    }
  };

  // ==================== HANDLERS INVENTARIO ====================
  const handleCrearVariante = async (e) => {
    e.preventDefault();
    setMensaje({ tipo: '', texto: '' });

    if (!formVariante.productoId) {
      mostrarFeedback('warning', 'Debes seleccionar un producto.');
      return;
    }

    try {
      setGuardando(true);
      await inventarioService.crearVariante({
        productoId: formVariante.productoId,
        talla: formVariante.talla,
        color: formVariante.color.trim().toUpperCase() || 'UNICO',
        stockInicial: Number(formVariante.stockInicial),
        stockMinimo: Number(formVariante.stockMinimo),
      });
      mostrarFeedback('success', 'Variante de inventario registrada correctamente.');
      setFormVariante({
        ...VARIANTE_INICIAL,
        productoId: productos.length > 0 ? productos[0].id : '',
      });
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo registrar la variante.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleAjustarStock = async (varianteId, tipo) => {
    setMensaje({ tipo: '', texto: '' });
    const cant = Number(ajustesCantidad[varianteId] ?? 1);

    if (isNaN(cant) || cant <= 0) {
      mostrarFeedback('warning', 'La cantidad a ajustar debe ser mayor a 0.');
      return;
    }

    try {
      setGuardando(true);
      await inventarioService.ajustarStock(
        varianteId,
        tipo,
        cant,
        `${tipo} manual desde Panel Admin`
      );
      mostrarFeedback('success', `Stock actualizado (${tipo} de ${cant} unid.).`);
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo ajustar el stock.'));
    } finally {
      setGuardando(false);
    }
  };

  // ==================== HANDLERS CATEGORÍAS ====================
  const handleGuardarCategoria = async (e) => {
    e.preventDefault();
    setMensaje({ tipo: '', texto: '' });

    if (!nombreCategoria.trim()) {
      mostrarFeedback('warning', 'El nombre de la categoría es obligatorio.');
      return;
    }

    try {
      setGuardando(true);
      if (editandoCategoriaId) {
        await categoriaService.actualizar(editandoCategoriaId, nombreCategoria.trim());
        mostrarFeedback('success', 'Categoría actualizada.');
      } else {
        await categoriaService.crear(nombreCategoria.trim());
        mostrarFeedback('success', 'Categoría creada.');
      }
      setNombreCategoria('');
      setEditandoCategoriaId(null);
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo guardar la categoría.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarCategoria = async (id) => {
    try {
      setGuardando(true);
      await categoriaService.eliminar(id);
      setConfirmarBorrarCategoriaId(null);
      mostrarFeedback('success', 'Categoría eliminada.');
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo eliminar la categoría.'));
      setConfirmarBorrarCategoriaId(null);
    } finally {
      setGuardando(false);
    }
  };

  // ==================== HANDLERS USUARIOS ====================
  const handleGuardarUsuario = async (e) => {
    e.preventDefault();
    setMensaje({ tipo: '', texto: '' });

    if (!editandoUsuarioId && formUsuario.password.length < 8) {
      mostrarFeedback('warning', 'La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    try {
      setGuardando(true);
      if (editandoUsuarioId) {
        await usuarioService.actualizar(editandoUsuarioId, {
          nombre: formUsuario.nombre.trim(),
          correo: formUsuario.correo.trim(),
          password: formUsuario.password ? formUsuario.password : null,
          rol: formUsuario.rol,
          activo: formUsuario.activo,
        });
        mostrarFeedback('success', 'Usuario actualizado correctamente.');
      } else {
        await usuarioService.crear({
          nombre: formUsuario.nombre.trim(),
          correo: formUsuario.correo.trim(),
          password: formUsuario.password,
          rol: formUsuario.rol,
          activo: formUsuario.activo,
        });
        mostrarFeedback('success', 'Usuario creado correctamente.');
      }
      setEditandoUsuarioId(null);
      setFormUsuario(USUARIO_INICIAL);
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo guardar el usuario.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleEditarUsuario = (u) => {
    setMensaje({ tipo: '', texto: '' });
    setEditandoUsuarioId(u.id);
    setFormUsuario({
      nombre: u.nombre,
      correo: u.correo,
      password: '',
      rol: u.rol,
      activo: u.activo,
    });
  };

  const handleToggleActivoUsuario = async (u) => {
    try {
      setGuardando(true);
      await usuarioService.cambiarActivo(u.id, !u.activo);
      mostrarFeedback(
        'success',
        `Usuario ${u.correo} ${!u.activo ? 'activado' : 'desactivado'}.`
      );
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo cambiar el estado del usuario.'));
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminarUsuario = async (id) => {
    try {
      setGuardando(true);
      await usuarioService.eliminar(id);
      setConfirmarBorrarUsuarioId(null);
      mostrarFeedback('success', 'Usuario eliminado.');
      await cargarTodo();
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'No se pudo eliminar el usuario.'));
      setConfirmarBorrarUsuarioId(null);
    } finally {
      setGuardando(false);
    }
  };

  const devolucionesPendientes = devoluciones.filter(
    (d) =>
      d.estado === ESTADOS_DEVOLUCION.SOLICITADA ||
      d.estado === ESTADOS_DEVOLUCION.EN_REVISION
  );

  const devolucionesFiltradas = devoluciones
    .filter((d) =>
      filtroEstadoDevolucion === 'TODOS' ? true : d.estado === filtroEstadoDevolucion
    )
    .sort((a, b) => Number(b.id) - Number(a.id));

  const resenasFiltradas = resenas.filter((r) => {
    const q = filtroResena.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.productoId || '').toLowerCase().includes(q) ||
      String(r.usuarioCorreo || '').toLowerCase().includes(q) ||
      String(r.comentario || '').toLowerCase().includes(q)
    );
  });

  return (
    <main className="container my-5">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <span className="text-warning fw-bold text-uppercase small">MODAEXPRESS</span>
          <h2 className="fw-bold mb-0">Panel de Administración</h2>
        </div>
        <button
          type="button"
          className="btn btn-outline-dark btn-sm fw-bold"
          onClick={cargarTodo}
          disabled={cargando}
        >
          ↻ Recargar datos
        </button>
      </div>

      {mensaje.texto && (
        <div
          className={`alert alert-${mensaje.tipo} alert-dismissible fade show shadow-sm`}
          role="alert"
        >
          {mensaje.texto}
          <button
            type="button"
            className="btn-close"
            aria-label="Cerrar"
            onClick={() => setMensaje({ tipo: '', texto: '' })}
          />
        </div>
      )}

      {/* Pestañas de navegación */}
      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link fw-bold ${pestanaActiva === 'productos' ? 'active text-dark' : 'text-muted'}`}
            onClick={() => setPestanaActiva('productos')}
          >
            Productos ({productos.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link fw-bold ${pestanaActiva === 'inventario' ? 'active text-dark' : 'text-muted'}`}
            onClick={() => setPestanaActiva('inventario')}
          >
            Inventario ({inventario.length})
            {alertasInventario.length > 0 && (
              <span className="badge bg-danger ms-2">{alertasInventario.length}</span>
            )}
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link fw-bold ${pestanaActiva === 'pagos' ? 'active text-dark' : 'text-muted'}`}
            onClick={() => setPestanaActiva('pagos')}
          >
            Pagos ({pagos.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link fw-bold ${pestanaActiva === 'categorias' ? 'active text-dark' : 'text-muted'}`}
            onClick={() => setPestanaActiva('categorias')}
          >
            Categorías ({categorias.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link fw-bold ${pestanaActiva === 'ordenes' ? 'active text-dark' : 'text-muted'}`}
            onClick={() => setPestanaActiva('ordenes')}
          >
            Órdenes ({boletas.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link fw-bold ${pestanaActiva === 'devoluciones' ? 'active text-dark' : 'text-muted'}`}
            onClick={() => setPestanaActiva('devoluciones')}
          >
            Devoluciones ({devoluciones.length})
            {devolucionesPendientes.length > 0 && (
              <span className="badge bg-warning text-dark ms-2">
                {devolucionesPendientes.length}
              </span>
            )}
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link fw-bold ${pestanaActiva === 'resenas' ? 'active text-dark' : 'text-muted'}`}
            onClick={() => setPestanaActiva('resenas')}
          >
            Reseñas ({resenas.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link fw-bold ${pestanaActiva === 'usuarios' ? 'active text-dark' : 'text-muted'}`}
            onClick={() => setPestanaActiva('usuarios')}
          >
            Usuarios ({usuarios.length})
          </button>
        </li>
      </ul>

      {cargando ? (
        <div className="text-center py-5">
          <div className="spinner-border text-dark" role="status" />
          <p className="text-muted mt-2">Cargando información...</p>
        </div>
      ) : (
        <>
          {/* ==================== PESTAÑA PRODUCTOS ==================== */}
          {pestanaActiva === 'productos' && (
            <div className="row g-4">
              <div className="col-lg-4">
                <div className="card shadow-sm border p-4 bg-white">
                  <h4 className="fw-bold mb-3 border-bottom pb-2">
                    {editandoProducto ? 'Editar Producto' : 'Nuevo Producto'}
                  </h4>
                  <form onSubmit={handleGuardarProducto}>
                    <div className="mb-2">
                      <label className="form-label small fw-bold">Código (ID)</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ej: PR005"
                        value={formProducto.id}
                        disabled={editandoProducto}
                        onChange={(e) => setFormProducto({ ...formProducto, id: e.target.value })}
                        required
                      />
                    </div>
                    <div className="mb-2">
                      <label className="form-label small fw-bold">Nombre</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ej: Chaqueta Mezclilla"
                        value={formProducto.nombre}
                        onChange={(e) =>
                          setFormProducto({ ...formProducto, nombre: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="mb-2">
                      <label className="form-label small fw-bold">Categoría</label>
                      <select
                        className="form-select form-select-sm"
                        value={formProducto.categoriaId}
                        onChange={(e) =>
                          setFormProducto({ ...formProducto, categoriaId: e.target.value })
                        }
                        required
                      >
                        {categorias.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="row g-2 mb-2">
                      <div className="col-6">
                        <label className="form-label small fw-bold">Precio ($)</label>
                        <input
                          type="number"
                          min="1"
                          className="form-control form-control-sm"
                          placeholder="15000"
                          value={formProducto.precio}
                          onChange={(e) =>
                            setFormProducto({ ...formProducto, precio: e.target.value })
                          }
                          required
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-bold">Stock Referencial</label>
                        <input
                          type="number"
                          min="0"
                          className="form-control form-control-sm"
                          placeholder="20"
                          value={formProducto.stock}
                          onChange={(e) =>
                            setFormProducto({ ...formProducto, stock: e.target.value })
                          }
                          required
                        />
                      </div>
                    </div>
                    <div className="mb-2">
                      <label className="form-label small fw-bold">Ruta o URL de imagen</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={formProducto.imagen}
                        onChange={(e) =>
                          setFormProducto({ ...formProducto, imagen: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label small fw-bold">Descripción</label>
                      <textarea
                        className="form-control form-control-sm"
                        rows="2"
                        value={formProducto.descripcion}
                        onChange={(e) =>
                          setFormProducto({ ...formProducto, descripcion: e.target.value })
                        }
                      />
                    </div>

                    <div className="d-grid gap-2">
                      <button
                        type="submit"
                        className="btn btn-dark fw-bold btn-sm py-2"
                        disabled={guardando}
                      >
                        {editandoProducto ? 'Guardar Cambios' : 'Agregar Producto'}
                      </button>
                      {editandoProducto && (
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm"
                          onClick={resetearFormProducto}
                        >
                          Cancelar Edición
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              </div>

              <div className="col-lg-8">
                <div className="card shadow-sm border p-4 bg-white">
                  <h4 className="fw-bold mb-3 border-bottom pb-2">Catálogo de Productos</h4>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead className="table-dark">
                        <tr>
                          <th>ID</th>
                          <th>Imagen</th>
                          <th>Producto</th>
                          <th>Categoría</th>
                          <th>Precio</th>
                          <th>Stock Ref.</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {productos.map((prod) => (
                          <tr key={prod.id}>
                            <td className="fw-bold">{prod.id}</td>
                            <td>
                              <img
                                src={prod.imagen}
                                alt={prod.nombre}
                                style={{ width: '42px', height: '42px', objectFit: 'cover' }}
                                className="rounded border"
                              />
                            </td>
                            <td>{prod.nombre}</td>
                            <td>
                              <span className="badge bg-light text-dark border">
                                {prod.categoriaNombre}
                              </span>
                            </td>
                            <td>${prod.precio.toLocaleString('es-CL')}</td>
                            <td>
                              <span
                                className={`badge ${
                                  prod.stock < 5 ? 'bg-danger' : 'bg-success'
                                }`}
                              >
                                {prod.stock} unid.
                              </span>
                            </td>
                            <td>
                              {confirmarBorrarProductoId === prod.id ? (
                                <div className="d-flex gap-1">
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => handleEliminarProducto(prod.id)}
                                  >
                                    Sí
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setConfirmarBorrarProductoId(null)}
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-warning btn-sm me-1 fw-bold"
                                    onClick={() => handleEditarProducto(prod)}
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => setConfirmarBorrarProductoId(prod.id)}
                                  >
                                    Borrar
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== PESTAÑA INVENTARIO ==================== */}
          {pestanaActiva === 'inventario' && (
            <div>
              {alertasInventario.length > 0 && (
                <div className="alert alert-warning shadow-sm mb-4" role="alert">
                  <strong>⚠️ Alertas de stock bajo ({alertasInventario.length}):</strong>{' '}
                  {alertasInventario
                    .map((a) => `${a.productoId} (${a.talla}/${a.color}: ${a.stockDisponible} disp.)`)
                    .join(' · ')}
                </div>
              )}

              <div className="row g-4">
                <div className="col-lg-4">
                  <div className="card shadow-sm border p-4 bg-white">
                    <h4 className="fw-bold mb-3 border-bottom pb-2">Nueva Variante de Stock</h4>
                    <form onSubmit={handleCrearVariante}>
                      <div className="mb-2">
                        <label className="form-label small fw-bold">Producto</label>
                        <select
                          className="form-select form-select-sm"
                          value={formVariante.productoId}
                          onChange={(e) =>
                            setFormVariante({ ...formVariante, productoId: e.target.value })
                          }
                          required
                        >
                          {productos.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.id} - {p.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="row g-2 mb-2">
                        <div className="col-6">
                          <label className="form-label small fw-bold">Talla</label>
                          <select
                            className="form-select form-select-sm"
                            value={formVariante.talla}
                            onChange={(e) =>
                              setFormVariante({ ...formVariante, talla: e.target.value })
                            }
                          >
                            <option value="S">S</option>
                            <option value="M">M</option>
                            <option value="L">L</option>
                            <option value="XL">XL</option>
                            <option value="UNICO">UNICO</option>
                          </select>
                        </div>
                        <div className="col-6">
                          <label className="form-label small fw-bold">Color</label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Ej: NEGRO o UNICO"
                            value={formVariante.color}
                            onChange={(e) =>
                              setFormVariante({ ...formVariante, color: e.target.value })
                            }
                            required
                          />
                        </div>
                      </div>
                      <div className="row g-2 mb-3">
                        <div className="col-6">
                          <label className="form-label small fw-bold">Stock Inicial</label>
                          <input
                            type="number"
                            min="0"
                            className="form-control form-control-sm"
                            value={formVariante.stockInicial}
                            onChange={(e) =>
                              setFormVariante({ ...formVariante, stockInicial: e.target.value })
                            }
                            required
                          />
                        </div>
                        <div className="col-6">
                          <label className="form-label small fw-bold">Stock Mínimo</label>
                          <input
                            type="number"
                            min="0"
                            className="form-control form-control-sm"
                            value={formVariante.stockMinimo}
                            onChange={(e) =>
                              setFormVariante({ ...formVariante, stockMinimo: e.target.value })
                            }
                            required
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="btn btn-dark btn-sm w-100 fw-bold py-2"
                        disabled={guardando}
                      >
                        Registrar Variante
                      </button>
                    </form>
                  </div>
                </div>

                <div className="col-lg-8">
                  <div className="card shadow-sm border p-4 bg-white">
                    <h4 className="fw-bold mb-3 border-bottom pb-2">
                      Existencias por Talla y Color (MS Inventario)
                    </h4>
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0">
                        <thead className="table-dark">
                          <tr>
                            <th>Producto</th>
                            <th>Talla</th>
                            <th>Color</th>
                            <th>Disponible</th>
                            <th>Reservado</th>
                            <th>Mínimo</th>
                            <th>Ajuste Rápido</th>
                          </tr>
                        </thead>
                        <tbody>
                          {inventario.length === 0 ? (
                            <tr>
                              <td colSpan="7" className="text-center text-muted py-4">
                                No hay variantes registradas o el microservicio de inventario (8083) no está disponible.
                              </td>
                            </tr>
                          ) : (
                            inventario.map((item) => (
                              <tr key={item.id}>
                                <td className="fw-bold">{item.productoId}</td>
                                <td>{item.talla}</td>
                                <td>{item.color}</td>
                                <td>
                                  <span
                                    className={`badge ${
                                      item.alertaStockBajo ? 'bg-danger' : 'bg-success'
                                    }`}
                                  >
                                    {item.stockDisponible} unid.
                                  </span>
                                </td>
                                <td>{item.stockReservado}</td>
                                <td className="text-muted small">{item.stockMinimo}</td>
                                <td>
                                  <div className="d-flex gap-1 align-items-center">
                                    <input
                                      type="number"
                                      min="1"
                                      className="form-control form-control-sm"
                                      style={{ width: '65px' }}
                                      value={ajustesCantidad[item.id] ?? 1}
                                      onChange={(e) =>
                                        setAjustesCantidad({
                                          ...ajustesCantidad,
                                          [item.id]: e.target.value,
                                        })
                                      }
                                    />
                                    <button
                                      type="button"
                                      className="btn btn-success btn-sm fw-bold"
                                      title="Registrar entrada de stock"
                                      onClick={() => handleAjustarStock(item.id, 'ENTRADA')}
                                      disabled={guardando}
                                    >
                                      +
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline-danger btn-sm fw-bold"
                                      title="Registrar salida de stock"
                                      onClick={() => handleAjustarStock(item.id, 'SALIDA')}
                                      disabled={guardando}
                                    >
                                      -
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== PESTAÑA PAGOS ==================== */}
          {pestanaActiva === 'pagos' && (
            <div>
              {resumenPagos && (
                <div className="row g-3 mb-4">
                  <div className="col-sm-6 col-lg-3">
                    <div className="card border-0 shadow-sm p-3 bg-white">
                      <span className="text-muted small fw-bold">Recaudado Aprobado</span>
                      <h4 className="fw-bold text-success mb-0">
                        ${Number(resumenPagos.totalRecaudado || 0).toLocaleString('es-CL')}
                      </h4>
                    </div>
                  </div>
                  <div className="col-sm-6 col-lg-3">
                    <div className="card border-0 shadow-sm p-3 bg-white">
                      <span className="text-muted small fw-bold">Total Reembolsado</span>
                      <h4 className="fw-bold text-danger mb-0">
                        ${Number(resumenPagos.totalReembolsado || 0).toLocaleString('es-CL')}
                      </h4>
                    </div>
                  </div>
                  <div className="col-sm-6 col-lg-3">
                    <div className="card border-0 shadow-sm p-3 bg-white">
                      <span className="text-muted small fw-bold">Ingreso Neto</span>
                      <h4 className="fw-bold text-dark mb-0">
                        ${Number(resumenPagos.ingresoNeto || 0).toLocaleString('es-CL')}
                      </h4>
                    </div>
                  </div>
                  <div className="col-sm-6 col-lg-3">
                    <div className="card border-0 shadow-sm p-3 bg-white">
                      <span className="text-muted small fw-bold">Transacciones (Aprob / Rech)</span>
                      <h4 className="fw-bold mb-0">
                        {resumenPagos.cantidadAprobados} / {resumenPagos.cantidadRechazados}
                      </h4>
                    </div>
                  </div>
                </div>
              )}

              <div className="card shadow-sm border p-4 bg-white">
                <h4 className="fw-bold mb-3 border-bottom pb-2">
                  Historial de Transacciones (MS Pagos)
                </h4>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-dark">
                      <tr>
                        <th>Transacción</th>
                        <th>Boleta</th>
                        <th>Cliente</th>
                        <th>Método</th>
                        <th>Monto</th>
                        <th>Estado</th>
                        <th>Fecha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagos.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="text-center text-muted py-4">
                            No hay pagos registrados o el microservicio de pagos (8084) no está disponible.
                          </td>
                        </tr>
                      ) : (
                        pagos.map((p) => (
                          <tr key={p.id}>
                            <td className="fw-bold font-monospace">{p.codigoTransaccion}</td>
                            <td>
                              {p.boletaId ? (
                                <Link to={`/ordenes/${p.boletaId}`} className="fw-bold">
                                  #{p.boletaId}
                                </Link>
                              ) : (
                                <span className="text-muted small">Sin boleta</span>
                              )}
                            </td>
                            <td className="small">{p.usuarioCorreo}</td>
                            <td className="small">
                              {p.metodoPago}
                              {p.ultimosDigitos ? ` (**** ${p.ultimosDigitos})` : ''}
                            </td>
                            <td className="fw-bold">${p.monto.toLocaleString('es-CL')}</td>
                            <td>
                              <span
                                className={`badge ${
                                  p.estado === 'APROBADO'
                                    ? 'bg-success'
                                    : p.estado === 'REEMBOLSADO'
                                    ? 'bg-warning text-dark'
                                    : 'bg-danger'
                                }`}
                              >
                                {p.estado}
                              </span>
                            </td>
                            <td className="small">
                              {new Date(p.fechaCreacion).toLocaleString('es-CL')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== PESTAÑA CATEGORÍAS ==================== */}
          {pestanaActiva === 'categorias' && (
            <div className="row g-4">
              <div className="col-md-4">
                <div className="card shadow-sm border p-4 bg-white">
                  <h4 className="fw-bold mb-3 border-bottom pb-2">
                    {editandoCategoriaId ? 'Editar Categoría' : 'Nueva Categoría'}
                  </h4>
                  <form onSubmit={handleGuardarCategoria}>
                    <div className="mb-3">
                      <label className="form-label small fw-bold">Nombre de categoría</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Ej: ACCESORIOS"
                        value={nombreCategoria}
                        onChange={(e) => setNombreCategoria(e.target.value)}
                        required
                      />
                    </div>
                    <div className="d-grid gap-2">
                      <button
                        type="submit"
                        className="btn btn-dark fw-bold"
                        disabled={guardando}
                      >
                        {editandoCategoriaId ? 'Actualizar' : 'Crear Categoría'}
                      </button>
                      {editandoCategoriaId && (
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm"
                          onClick={() => {
                            setEditandoCategoriaId(null);
                            setNombreCategoria('');
                          }}
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              </div>

              <div className="col-md-8">
                <div className="card shadow-sm border p-4 bg-white">
                  <h4 className="fw-bold mb-3 border-bottom pb-2">Categorías Registradas</h4>
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-dark">
                      <tr>
                        <th>ID</th>
                        <th>Nombre</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categorias.map((cat) => (
                        <tr key={cat.id}>
                          <td>{cat.id}</td>
                          <td className="fw-bold">{cat.nombre}</td>
                          <td>
                            {confirmarBorrarCategoriaId === cat.id ? (
                              <div className="d-flex gap-1">
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleEliminarCategoria(cat.id)}
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => setConfirmarBorrarCategoriaId(null)}
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-warning btn-sm me-1 fw-bold"
                                  onClick={() => {
                                    setEditandoCategoriaId(cat.id);
                                    setNombreCategoria(cat.nombre);
                                  }}
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => setConfirmarBorrarCategoriaId(cat.id)}
                                >
                                  Eliminar
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== PESTAÑA ÓRDENES ==================== */}
          {pestanaActiva === 'ordenes' && (
            <div className="card shadow-sm border p-4 bg-white">
              <div className="d-flex justify-content-between align-items-center mb-3 border-bottom pb-2">
                <h4 className="fw-bold mb-0">Todas las Boletas</h4>
                <Link to="/ordenes" className="btn btn-sm btn-dark fw-bold">
                  Vista completa de órdenes →
                </Link>
              </div>
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-dark">
                    <tr>
                      <th>Boleta</th>
                      <th>Fecha</th>
                      <th>Cliente</th>
                      <th>Total</th>
                      <th>Estado</th>
                      <th>Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {boletas.map((b) => {
                      const devAsociada = devoluciones
                        .filter((d) => Number(d.pedidoId) === Number(b.id))
                        .sort((x, y) => Number(y.id) - Number(x.id))[0];

                      return (
                        <tr key={b.id}>
                          <td className="fw-bold">#{b.id}</td>
                          <td className="small">{new Date(b.fecha).toLocaleString('es-CL')}</td>
                          <td>
                            {b.usuarioNombre} <small className="text-muted">({b.usuarioCorreo})</small>
                          </td>
                          <td className="fw-bold">${b.total.toLocaleString('es-CL')}</td>
                          <td>
                            <span className="badge bg-dark">{b.estado}</span>
                            {devAsociada && (
                              <span
                                className={`badge ms-1 ${
                                  BADGE_DEVOLUCION[devAsociada.estado] || 'bg-secondary'
                                }`}
                              >
                                {ETIQUETAS_ESTADO_DEVOLUCION[devAsociada.estado] ||
                                  devAsociada.estado}
                              </span>
                            )}
                          </td>
                          <td>
                            <Link
                              to={`/ordenes/${b.id}`}
                              className="btn btn-sm btn-outline-dark fw-bold"
                            >
                              Gestionar
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== PESTAÑA DEVOLUCIONES ==================== */}
          {pestanaActiva === 'devoluciones' && (
            <div className="card shadow-sm border p-4 bg-white">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 border-bottom pb-3">
                <div>
                  <h4 className="fw-bold mb-0">Solicitudes de Devolución (MS Devoluciones)</h4>
                  <small className="text-muted">
                    Revisa y aprueba o rechaza las devoluciones solicitadas por los clientes.
                  </small>
                </div>

                <div className="d-flex align-items-center gap-2">
                  <label htmlFor="filtroDevAdmin" className="small fw-bold mb-0">
                    Filtrar:
                  </label>
                  <select
                    id="filtroDevAdmin"
                    className="form-select form-select-sm w-auto"
                    value={filtroEstadoDevolucion}
                    onChange={(e) => setFiltroEstadoDevolucion(e.target.value)}
                  >
                    <option value="TODOS">Todas ({devoluciones.length})</option>
                    <option value={ESTADOS_DEVOLUCION.SOLICITADA}>En espera de aprobación</option>
                    <option value={ESTADOS_DEVOLUCION.EN_REVISION}>En revisión</option>
                    <option value={ESTADOS_DEVOLUCION.APROBADA}>Aprobadas</option>
                    <option value={ESTADOS_DEVOLUCION.RECHAZADA}>Rechazadas</option>
                    <option value={ESTADOS_DEVOLUCION.FINALIZADA}>Finalizadas</option>
                    <option value={ESTADOS_DEVOLUCION.CANCELADA}>Canceladas</option>
                  </select>
                </div>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-dark">
                    <tr>
                      <th>ID</th>
                      <th>Boleta</th>
                      <th>Cliente</th>
                      <th>Motivo y Prendas</th>
                      <th>Monto</th>
                      <th>Fecha</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {devolucionesFiltradas.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="text-center text-muted py-4">
                          No hay solicitudes de devolución registradas con este filtro.
                        </td>
                      </tr>
                    ) : (
                      devolucionesFiltradas.map((dev) => {
                        const pendiente =
                          dev.estado === ESTADOS_DEVOLUCION.SOLICITADA ||
                          dev.estado === ESTADOS_DEVOLUCION.EN_REVISION;

                        const motivoTexto =
                          MOTIVOS_DEVOLUCION.find((m) => m.value === dev.motivo)?.label ||
                          dev.motivo;

                        return (
                          <tr key={dev.id}>
                            <td className="fw-bold">#{dev.id}</td>
                            <td>
                              <Link to={`/ordenes/${dev.pedidoId}`} className="fw-bold">
                                #{dev.pedidoId}
                              </Link>
                            </td>
                            <td className="small">{dev.usuarioEmail}</td>
                            <td>
                              <div className="fw-bold small">
                                {dev.tipoDevolucion.replace('_', ' ')} — {motivoTexto}
                              </div>
                              {dev.descripcion && (
                                <div className="text-muted small fst-italic">
                                  "{dev.descripcion}"
                                </div>
                              )}
                              {Array.isArray(dev.detalles) && dev.detalles.length > 0 && (
                                <div className="small text-muted mt-1">
                                  {dev.detalles
                                    .map(
                                      (det) =>
                                        `${det.nombreProducto || det.productoId} x${det.cantidad}${
                                          det.tallaSolicitada
                                            ? ` (Cambio talla: ${det.tallaSolicitada})`
                                            : ''
                                        }`
                                    )
                                    .join(' · ')}
                                </div>
                              )}
                            </td>
                            <td className="fw-bold">
                              ${Number(dev.montoTotal || 0).toLocaleString('es-CL')}
                            </td>
                            <td className="small">
                              {new Date(dev.fechaSolicitud).toLocaleString('es-CL')}
                            </td>
                            <td>
                              <span
                                className={`badge ${
                                  BADGE_DEVOLUCION[dev.estado] || 'bg-secondary'
                                }`}
                              >
                                {ETIQUETAS_ESTADO_DEVOLUCION[dev.estado] || dev.estado}
                              </span>
                            </td>
                            <td>
                              {pendiente ? (
                                rechazandoDevolucionId === dev.id ? (
                                  <div style={{ minWidth: '210px' }}>
                                    <input
                                      type="text"
                                      className="form-control form-control-sm mb-1"
                                      placeholder="Motivo del rechazo..."
                                      value={motivoRechazo}
                                      onChange={(e) => setMotivoRechazo(e.target.value)}
                                    />
                                    <div className="d-flex gap-1">
                                      <button
                                        type="button"
                                        className="btn btn-danger btn-sm fw-bold"
                                        onClick={() => handleConfirmarRechazoDevolucion(dev)}
                                        disabled={guardando}
                                      >
                                        Confirmar
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => {
                                          setRechazandoDevolucionId(null);
                                          setMotivoRechazo('');
                                        }}
                                        disabled={guardando}
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="d-flex flex-wrap gap-1">
                                    <button
                                      type="button"
                                      className="btn btn-success btn-sm fw-bold"
                                      onClick={() => handleAprobarDevolucion(dev)}
                                      disabled={guardando}
                                    >
                                      Aprobar
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-sm fw-bold"
                                      onClick={() => {
                                        setRechazandoDevolucionId(dev.id);
                                        setMotivoRechazo('');
                                      }}
                                      disabled={guardando}
                                    >
                                      Rechazar
                                    </button>
                                  </div>
                                )
                              ) : (
                                <Link
                                  to={`/ordenes/${dev.pedidoId}`}
                                  className="btn btn-sm btn-outline-dark"
                                >
                                  Ver boleta
                                </Link>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== PESTAÑA RESEÑAS ==================== */}
          {pestanaActiva === 'resenas' && (
            <div className="card shadow-sm border p-4 bg-white">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 border-bottom pb-3">
                <div>
                  <h4 className="fw-bold mb-0">Moderación de Reseñas (MS Reseñas)</h4>
                  <small className="text-muted">
                    Controla la visibilidad de las reseñas verificadas en las fichas de producto.
                  </small>
                </div>

                <input
                  type="text"
                  className="form-control form-control-sm"
                  style={{ maxWidth: '280px' }}
                  placeholder="Buscar por producto, correo o texto..."
                  value={filtroResena}
                  onChange={(e) => setFiltroResena(e.target.value)}
                />
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-dark">
                    <tr>
                      <th>ID</th>
                      <th>Producto</th>
                      <th>Boleta</th>
                      <th>Cliente</th>
                      <th>Nota / Calce</th>
                      <th>Comentario</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resenasFiltradas.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="text-center text-muted py-4">
                          No hay reseñas registradas o el microservicio de reseñas (8090) no está disponible.
                        </td>
                      </tr>
                    ) : (
                      resenasFiltradas.map((r) => (
                        <tr key={r.id}>
                          <td className="fw-bold">#{r.id}</td>
                          <td>
                            <Link to={`/detalle/${r.productoId}`} className="fw-bold">
                              {r.productoId}
                            </Link>
                          </td>
                          <td>
                            <Link to={`/ordenes/${r.boletaId}`} className="fw-bold">
                              #{r.boletaId}
                            </Link>
                          </td>
                          <td className="small">
                            <div className="fw-bold">{r.usuarioNombre}</div>
                            <span className="text-muted">{r.usuarioCorreo}</span>
                          </td>
                          <td>
                            <div className="text-warning fw-bold">
                              {'★'.repeat(r.calificacion)}
                              {'☆'.repeat(5 - r.calificacion)}
                            </div>
                            <span className="badge bg-light text-dark border">
                              {r.tallaComprada || 'UNICO'} · {r.calce}
                            </span>
                          </td>
                          <td className="small" style={{ maxWidth: '280px' }}>
                            {r.comentario}
                          </td>
                          <td>
                            <span className={`badge ${r.visible ? 'bg-success' : 'bg-secondary'}`}>
                              {r.visible ? 'Visible' : 'Oculta'}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-sm fw-bold ${
                                r.visible ? 'btn-outline-danger' : 'btn-outline-success'
                              }`}
                              onClick={() => handleToggleVisibilidadResena(r)}
                              disabled={guardando}
                            >
                              {r.visible ? 'Ocultar' : 'Mostrar'}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== PESTAÑA USUARIOS ==================== */}
          {pestanaActiva === 'usuarios' && (
            <div className="row g-4">
              <div className="col-lg-4">
                <div className="card shadow-sm border p-4 bg-white">
                  <h4 className="fw-bold mb-3 border-bottom pb-2">
                    {editandoUsuarioId ? 'Editar Usuario' : 'Nuevo Usuario'}
                  </h4>
                  <form onSubmit={handleGuardarUsuario}>
                    <div className="mb-2">
                      <label className="form-label small fw-bold">Nombre</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={formUsuario.nombre}
                        onChange={(e) =>
                          setFormUsuario({ ...formUsuario, nombre: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="mb-2">
                      <label className="form-label small fw-bold">Correo</label>
                      <input
                        type="email"
                        className="form-control form-control-sm"
                        value={formUsuario.correo}
                        onChange={(e) =>
                          setFormUsuario({ ...formUsuario, correo: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="mb-2">
                      <label className="form-label small fw-bold">
                        {editandoUsuarioId ? 'Nueva contraseña (opcional)' : 'Contraseña'}
                      </label>
                      <input
                        type="password"
                        className="form-control form-control-sm"
                        placeholder={
                          editandoUsuarioId ? 'Dejar vacío para mantener' : 'Mínimo 8 caracteres'
                        }
                        value={formUsuario.password}
                        onChange={(e) =>
                          setFormUsuario({ ...formUsuario, password: e.target.value })
                        }
                        required={!editandoUsuarioId}
                      />
                    </div>
                    <div className="mb-2">
                      <label className="form-label small fw-bold">Rol</label>
                      <select
                        className="form-select form-select-sm"
                        value={formUsuario.rol}
                        onChange={(e) => setFormUsuario({ ...formUsuario, rol: e.target.value })}
                      >
                        <option value="CLIENTE">CLIENTE</option>
                        <option value="VENDEDOR">VENDEDOR</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </div>
                    <div className="form-check mb-3">
                      <input
                        id="checkUsuarioActivo"
                        type="checkbox"
                        className="form-check-input"
                        checked={formUsuario.activo}
                        onChange={(e) =>
                          setFormUsuario({ ...formUsuario, activo: e.target.checked })
                        }
                      />
                      <label className="form-check-label small fw-bold" htmlFor="checkUsuarioActivo">
                        Cuenta activa
                      </label>
                    </div>

                    <div className="d-grid gap-2">
                      <button
                        type="submit"
                        className="btn btn-dark btn-sm fw-bold py-2"
                        disabled={guardando}
                      >
                        {editandoUsuarioId ? 'Guardar Cambios' : 'Crear Usuario'}
                      </button>
                      {editandoUsuarioId && (
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm"
                          onClick={() => {
                            setEditandoUsuarioId(null);
                            setFormUsuario(USUARIO_INICIAL);
                          }}
                        >
                          Cancelar Edición
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              </div>

              <div className="col-lg-8">
                <div className="card shadow-sm border p-4 bg-white">
                  <h4 className="fw-bold mb-3 border-bottom pb-2">Cuentas Registradas</h4>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0">
                      <thead className="table-dark">
                        <tr>
                          <th>ID</th>
                          <th>Nombre</th>
                          <th>Correo</th>
                          <th>Rol</th>
                          <th>Estado</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usuarios.map((u) => (
                          <tr key={u.id}>
                            <td>{u.id}</td>
                            <td className="fw-bold">{u.nombre}</td>
                            <td className="small">{u.correo}</td>
                            <td>
                              <span
                                className={`badge ${
                                  u.rol === 'ADMIN'
                                    ? 'bg-warning text-dark'
                                    : u.rol === 'VENDEDOR'
                                    ? 'bg-info text-dark'
                                    : 'bg-secondary'
                                }`}
                              >
                                {u.rol}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`badge ${u.activo ? 'bg-success' : 'bg-danger'}`}
                              >
                                {u.activo ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                            <td>
                              {confirmarBorrarUsuarioId === u.id ? (
                                <div className="d-flex gap-1">
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => handleEliminarUsuario(u.id)}
                                  >
                                    Sí
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setConfirmarBorrarUsuarioId(null)}
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <div className="d-flex flex-wrap gap-1">
                                  <button
                                    type="button"
                                    className="btn btn-warning btn-sm fw-bold"
                                    onClick={() => handleEditarUsuario(u)}
                                  >
                                    Editar
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-outline-dark btn-sm"
                                    onClick={() => handleToggleActivoUsuario(u)}
                                  >
                                    {u.activo ? 'Desactivar' : 'Activar'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => setConfirmarBorrarUsuarioId(u.id)}
                                  >
                                    Eliminar
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
};