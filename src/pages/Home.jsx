import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { productoService } from '../services/productoService';
import { extraerMensajeError } from '../services/api';

export const Home = () => {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    const cargarDestacados = async () => {
      try {
        setCargando(true);
        const data = await productoService.listar();
        if (activo) {
          setProductos(data.slice(0, 4));
          setError('');
        }
      } catch (err) {
        if (activo) {
          setError(extraerMensajeError(err, 'No se pudieron cargar los productos destacados.'));
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarDestacados();
    return () => {
      activo = false;
    };
  }, []);

  return (
    <main className="container my-4">
      {/* Hero Section */}
      <section
        className="p-5 mb-5 rounded text-white shadow"
        style={{
          background:
            "linear-gradient(rgba(45, 34, 28, 0.72), rgba(45, 34, 28, 0.82)), url('/img/fondo-algodon.jpg') center/cover no-repeat",
          minHeight: '350px',
        }}
      >
        <div className="col-md-8">
          <span className="badge bg-warning text-dark mb-3 px-3 py-2 fw-bold">
            NUEVA COLECCIÓN 2026
          </span>
          <h2 className="display-4 fw-bold">Viste tu estilo</h2>
          <p className="lead fs-5 mb-4">
            Descubre nuestra colección de ropa para hombres, mujeres y niños. Moda moderna, precios accesibles y productos de calidad.
          </p>
          <Link to="/productos" className="btn btn-warning btn-lg fw-bold px-4">
            Ver productos
          </Link>
        </div>
      </section>

      {/* Destacados */}
      <section className="bg-white p-4 rounded shadow-sm border mb-5">
        <div className="text-center mb-4">
          <span className="text-warning fw-bold text-uppercase small">MODAEXPRESS</span>
          <h2 className="fw-bold text-dark">Productos destacados</h2>
          <p className="text-muted">
            Encuentra prendas para cada ocasión y descubre nuestros productos más destacados.
          </p>
        </div>

        {cargando && (
          <div className="text-center py-4">
            <div className="spinner-border text-dark" role="status">
              <span className="visually-hidden">Cargando productos...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="alert alert-danger text-center" role="alert">
            {error}
          </div>
        )}

        {!cargando && !error && (
          <div className="row g-4">
            {productos.map((prod) => (
              <div className="col-md-6 col-lg-3" key={prod.id}>
                <div className="card h-100 border shadow-sm">
                  <img
                    src={prod.imagen}
                    className="card-img-top"
                    alt={prod.nombre}
                    style={{ height: '240px', objectFit: 'cover' }}
                  />
                  <div className="card-body d-flex flex-column justify-content-between text-center">
                    <div>
                      <span className="text-warning fw-bold small text-uppercase">
                        {prod.categoriaNombre}
                      </span>
                      <h5 className="card-title fw-bold my-2">{prod.nombre}</h5>
                      <p className="fw-bold text-dark mb-0">
                        ${prod.precio.toLocaleString('es-CL')}
                      </p>
                    </div>
                    <Link to={`/detalle/${prod.id}`} className="btn btn-dark w-100 fw-bold mt-3">
                      Ver producto
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};