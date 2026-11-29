import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productoService } from '../services/productoService';
import { categoriaService } from '../services/categoriaService';
import { extraerMensajeError } from '../services/api';

export const Catalog = () => {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [categoriaActiva, setCategoriaActiva] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    categoriaService
      .listar()
      .then(setCategorias)
      .catch(() => {
        // Si falla categorías, se sigue mostrando el catálogo general
      });
  }, []);

  useEffect(() => {
    let activo = true;

    const cargarProductos = async () => {
      try {
        setCargando(true);
        const data = await productoService.listar(categoriaActiva);
        if (activo) {
          setProductos(data);
          setError('');
        }
      } catch (err) {
        if (activo) {
          setError(extraerMensajeError(err, 'No se pudo cargar el catálogo de productos.'));
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarProductos();
    return () => {
      activo = false;
    };
  }, [categoriaActiva]);

  return (
    <main className="container my-5">
      <div className="text-center mb-4">
        <span className="text-warning fw-bold text-uppercase small">MODAEXPRESS</span>
        <h2 className="fw-bold">Catálogo de Productos</h2>
      </div>

      {/* Filtro por categoría */}
      {categorias.length > 0 && (
        <div className="d-flex justify-content-center flex-wrap gap-2 mb-4">
          <button
            type="button"
            className={`btn btn-sm fw-bold ${
              categoriaActiva === null ? 'btn-dark' : 'btn-outline-dark'
            }`}
            onClick={() => setCategoriaActiva(null)}
          >
            Todas
          </button>
          {categorias.map((cat) => (
            <button
              type="button"
              key={cat.id}
              className={`btn btn-sm fw-bold ${
                categoriaActiva === cat.id ? 'btn-dark' : 'btn-outline-dark'
              }`}
              onClick={() => setCategoriaActiva(cat.id)}
            >
              {cat.nombre}
            </button>
          ))}
        </div>
      )}

      {cargando && (
        <div className="text-center py-5">
          <div className="spinner-border text-dark" role="status">
            <span className="visually-hidden">Cargando catálogo...</span>
          </div>
          <p className="text-muted mt-2">Cargando catálogo...</p>
        </div>
      )}

      {error && (
        <div className="alert alert-danger text-center" role="alert">
          {error}
        </div>
      )}

      {!cargando && !error && productos.length === 0 && (
        <div className="alert alert-light border text-center">
          No hay productos disponibles en esta categoría.
        </div>
      )}

      {!cargando && !error && productos.length > 0 && (
        <div className="row g-4">
          {productos.map((prod) => (
            <div className="col-md-6 col-lg-3" key={prod.id}>
              <div className="card h-100 border shadow-sm p-2">
                <img
                  src={prod.imagen}
                  className="card-img-top rounded"
                  alt={prod.nombre}
                  style={{ height: '240px', objectFit: 'cover' }}
                />
                <div className="card-body d-flex flex-column justify-content-between">
                  <div>
                    <span className="text-warning fw-bold small text-uppercase">
                      {prod.categoriaNombre}
                    </span>
                    <h5 className="card-title fw-bold my-2">{prod.nombre}</h5>
                    <div className="d-flex justify-content-between align-items-center mb-3">
                      <strong className="fs-5">${prod.precio.toLocaleString('es-CL')}</strong>
                      <span
                        className={`badge border ${
                          prod.stock > 0 ? 'bg-light text-dark' : 'bg-danger text-white'
                        }`}
                      >
                        {prod.stock > 0 ? `Stock: ${prod.stock}` : 'Agotado'}
                      </span>
                    </div>
                  </div>
                  <Link to={`/detalle/${prod.id}`} className="btn btn-dark w-100 fw-bold">
                    Ver detalle
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
};