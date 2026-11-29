import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { productoService } from '../services/productoService';
import { categoriaService } from '../services/categoriaService';
import { boletaService } from '../services/boletaService';
import { usuarioService } from '../services/usuarioService';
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
    } catch (err) {
      mostrarFeedback('danger', extraerMensajeError(err, 'Error al cargar los datos del panel.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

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
                        <label className="form-label small fw-bold">Stock</label>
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
                  <h4 className="fw-bold mb-3 border-bottom pb-2">Inventario Actual</h4>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead className="table-dark">
                        <tr>
                          <th>ID</th>
                          <th>Imagen</th>
                          <th>Producto</th>
                          <th>Categoría</th>
                          <th>Precio</th>
                          <th>Stock</th>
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
                    {boletas.map((b) => (
                      <tr key={b.id}>
                        <td className="fw-bold">#{b.id}</td>
                        <td className="small">{new Date(b.fecha).toLocaleString('es-CL')}</td>
                        <td>
                          {b.usuarioNombre} <small className="text-muted">({b.usuarioCorreo})</small>
                        </td>
                        <td className="fw-bold">${b.total.toLocaleString('es-CL')}</td>
                        <td>
                          <span className="badge bg-dark">{b.estado}</span>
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
                    ))}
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