import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { boletaService } from '../services/boletaService';
import { extraerMensajeError } from '../services/api';
import { useAuth } from '../context/AuthContext';

const BADGE_ESTADO = {
  PENDIENTE: 'bg-warning text-dark',
  PAGADA: 'bg-success text-white',
  ENVIADA: 'bg-info text-dark',
  ENTREGADA: 'bg-primary text-white',
  CANCELADA: 'bg-danger text-white',
  DEVUELTA: 'bg-warning text-dark',
};

export const OrdersList = () => {
  const { rol } = useAuth();
  const [boletas, setBoletas] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    const cargarBoletas = async () => {
      try {
        setCargando(true);
        const data = await boletaService.listarTodas();
        if (activo) {
          setBoletas(data);
          setError('');
        }
      } catch (err) {
        if (activo) {
          setError(extraerMensajeError(err, 'No se pudieron cargar las órdenes.'));
        }
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarBoletas();
    return () => {
      activo = false;
    };
  }, []);

  const boletasFiltradas = boletas.filter((b) => {
    const coincideEstado = filtroEstado === 'TODOS' || b.estado === filtroEstado;
    const termino = busqueda.trim().toLowerCase();
    const coincideBusqueda =
      !termino ||
      String(b.id).includes(termino) ||
      b.usuarioNombre.toLowerCase().includes(termino) ||
      b.usuarioCorreo.toLowerCase().includes(termino);
    return coincideEstado && coincideBusqueda;
  });

  return (
    <main className="container my-5">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <span className="text-warning fw-bold text-uppercase small">GESTIÓN DE VENTAS</span>
          <h2 className="fw-bold mb-0">Órdenes y Boletas</h2>
        </div>
        <span className="badge bg-dark px-3 py-2">Perfil: {rol}</span>
      </div>

      {/* Filtros */}
      <div className="card shadow-sm border-0 p-3 mb-4 bg-white">
        <div className="row g-3 align-items-center">
          <div className="col-md-6">
            <input
              type="text"
              className="form-control"
              placeholder="Buscar por N° boleta, cliente o correo..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="col-md-4">
            <select
              className="form-select"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
            >
              <option value="TODOS">Todos los estados</option>
              <option value="PENDIENTE">PENDIENTE</option>
              <option value="PAGADA">PAGADA</option>
              <option value="ENVIADA">ENVIADA</option>
              <option value="ENTREGADA">ENTREGADA</option>
              <option value="CANCELADA">CANCELADA</option>
              <option value="DEVUELTA">DEVUELTA</option>
            </select>
          </div>
          <div className="col-md-2 text-md-end text-muted small">
            Total: <strong>{boletasFiltradas.length}</strong>
          </div>
        </div>
      </div>

      {cargando && (
        <div className="text-center py-5">
          <div className="spinner-border text-dark" role="status" />
          <p className="text-muted mt-2">Cargando órdenes...</p>
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {!cargando && !error && (
        <div className="card shadow-sm border-0 bg-white">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-dark">
                <tr>
                  <th>N° Boleta</th>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Prendas</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {boletasFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center text-muted py-4">
                      No se encontraron boletas con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  boletasFiltradas.map((boleta) => (
                    <tr key={boleta.id}>
                      <td className="fw-bold">#{boleta.id}</td>
                      <td className="small">
                        {new Date(boleta.fecha).toLocaleString('es-CL')}
                      </td>
                      <td>
                        <div className="fw-bold">{boleta.usuarioNombre}</div>
                        <div className="text-muted small">{boleta.usuarioCorreo}</div>
                      </td>
                      <td>
                        {boleta.detalles.reduce((acc, d) => acc + d.cantidad, 0)} unid.
                      </td>
                      <td className="fw-bold">${boleta.total.toLocaleString('es-CL')}</td>
                      <td>
                        <span className={`badge ${BADGE_ESTADO[boleta.estado] || 'bg-secondary'}`}>
                          {boleta.estado}
                        </span>
                      </td>
                      <td>
                        <Link
                          to={`/ordenes/${boleta.id}`}
                          className="btn btn-sm btn-outline-dark fw-bold"
                        >
                          Ver detalle
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
};