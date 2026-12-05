import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { productoService } from '../services/productoService';
import { categoriaService } from '../services/categoriaService';
import { inventarioService } from '../services/inventarioService';
import { extraerMensajeError } from '../services/api';

export const Catalog = () => {
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [stockPorProducto, setStockPorProducto] = useState({});
  const [categoriaActiva, setCategoriaActiva] = useState('Todas');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    const cargarDatos = async () => {
      try {
        setCargando(true);
        const [prodsRes, catsRes, invRes] = await Promise.allSettled([
          productoService.listar(),
          categoriaService.listar(),
          inventarioService.listar(),
        ]);

        if (!activo) return;

        if (prodsRes.status === 'rejected') {
          setError(extraerMensajeError(prodsRes.reason, 'No se pudo cargar el catálogo.'));
          return;
        }

        setProductos(prodsRes.value);
        if (catsRes.status === 'fulfilled') {
          setCategorias(catsRes.value);
        }

        if (invRes.status === 'fulfilled' && Array.isArray(invRes.value)) {
          const mapaStock = {};
          for (const item of invRes.value) {
            mapaStock[item.productoId] =
              (mapaStock[item.productoId] || 0) + Number(item.stockDisponible || 0);
          }
          setStockPorProducto(mapaStock);
        }

        setError('');
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarDatos();
    return () => {
      activo = false;
    };
  }, []);

  const productosFiltrados = useMemo(() => {
    if (categoriaActiva === 'Todas') return productos;
    return productos.filter(
      (p) => p.categoriaNombre?.toUpperCase() === categoriaActiva.toUpperCase()
    );
  }, [productos, categoriaActiva]);

  const obtenerStockReal = (prod) => {
    if (Object.prototype.hasOwnProperty.call(stockPorProducto, prod.id)) {
      return stockPorProducto[prod.id];
    }
    return prod.stock;
  };

  return (
    <main className="container my-5">
      <div className="text-center mb-4">
        <span className="text-warning fw-bold text-uppercase small">MODAEXPRESS</span>
        <h2 className="fw-bold">Catálogo de Productos</h2>
      </div>

      {/* Filtros por categoría */}
      <div className="d-flex justify-content-center flex-wrap gap-2 mb-4">
        <button
          type="button"
          className={`btn btn-sm fw-bold ${
            categoriaActiva === 'Todas' ? 'btn-dark' : 'btn-outline-dark'
          }`}
          onClick={() => setCategoriaActiva('Todas')}
        >
          Todas
        </button>
        {categorias.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`btn btn-sm fw-bold ${
              categoriaActiva === cat.nombre ? 'btn-dark' : 'btn-outline-dark'
            }`}
            onClick={() => setCategoriaActiva(cat.nombre)}
          >
            {cat.nombre}
          </button>
        ))}
      </div>

      {cargando ? (
        <div className="text-center py-5">
          <div className="spinner-border text-dark" role="status" />
        </div>
      ) : error ? (
        <div className="alert alert-danger text-center">{error}</div>
      ) : (
        <div className="row g-4">
          {productosFiltrados.map((prod) => {
            const stockReal = obtenerStockReal(prod);
            return (
              <div key={prod.id} className="col-sm-6 col-md-4 col-lg-3">
                <div className="card h-100 border-0 shadow-sm">
                  <img
                    src={prod.imagen}
                    alt={prod.nombre}
                    className="card-img-top"
                    style={{ height: '240px', objectFit: 'cover' }}
                  />
                  <div className="card-body d-flex flex-column">
                    <span className="text-warning fw-bold small text-uppercase mb-1">
                      {prod.categoriaNombre}
                    </span>
                    <h6 className="fw-bold mb-2">{prod.nombre}</h6>
                    <div className="d-flex justify-content-between align-items-center mb-3 mt-auto">
                      <strong className="fs-5">${prod.precio.toLocaleString('es-CL')}</strong>
                      <span
                        className={`badge border ${
                          stockReal > 0 ? 'bg-light text-dark' : 'bg-danger text-white'
                        }`}
                      >
                        Stock total: {stockReal}
                      </span>
                    </div>
                    <Link to={`/detalle/${prod.id}`} className="btn btn-dark btn-sm fw-bold w-100">
                      Ver detalle
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
};