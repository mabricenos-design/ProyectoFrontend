import React, { useEffect, useMemo, useState } from 'react';
import { boletaService } from '../services/boletaService';
import { extraerMensajeError } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ReporteVentas() {
  const { rol } = useAuth();
  const esAdmin = rol === 'ADMIN';

  const [boletas, setBoletas] = useState([]);
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargarVentas = async () => {
    setCargando(true);
    setError('');
    try {
      const data = await boletaService.listarTodas();
      setBoletas(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extraerMensajeError(err, 'Error al cargar el reporte de ventas desde el Gateway.'));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarVentas();
  }, []);

  const boletasFiltradas = useMemo(() => {
    return boletas.filter((b) => {
      if (filtroEstado !== 'TODOS' && b.estado !== filtroEstado) return false;
      const fechaStr = (b.fecha || b.fechaCreacion || '').slice(0, 10);
      if (fechaDesde && fechaStr && fechaStr < fechaDesde) return false;
      if (fechaHasta && fechaStr && fechaStr > fechaHasta) return false;
      return true;
    });
  }, [boletas, filtroEstado, fechaDesde, fechaHasta]);

  const metricas = useMemo(() => {
    let recaudado = 0;
    let validas = 0;
    let devueltas = 0;
    let montoDevuelto = 0;

    boletasFiltradas.forEach((b) => {
      const total = Number(b.total || 0);
      if (b.estado === 'DEVUELTA') {
        devueltas += 1;
        montoDevuelto += total;
      } else if (b.estado !== 'CANCELADA') {
        validas += 1;
        recaudado += total;
      }
    });

    const ticketPromedio = validas > 0 ? Math.round(recaudado / validas) : 0;
    return { recaudado, validas, devueltas, montoDevuelto, ticketPromedio };
  }, [boletasFiltradas]);

  const handleDevolucion = async (id) => {
    if (!window.confirm(`¿Confirmas registrar la devolución de la Boleta #${id}? El stock se repondrá automáticamente.`)) {
      return;
    }
    setError('');
    setMensaje('');
    try {
      await boletaService.devolver(id);
      setMensaje(`Devolución registrada para Boleta #${id}. Stock repuesto en inventario.`);
      await cargarVentas();
    } catch (err) {
      setError(extraerMensajeError(err, 'No se pudo procesar la devolución.'));
    }
  };

  const exportarCSV = () => {
    const encabezados = ['ID Boleta', 'Fecha', 'Cliente', 'Estado', 'Subtotal', 'Envio', 'Total'];
    const filas = boletasFiltradas.map((b) => [
      b.id,
      b.fecha || b.fechaCreacion || '',
      b.usuarioNombre || b.usuario?.nombre || b.usuarioCorreo || 'Cliente',
      b.estado,
      b.subtotal || 0,
      b.envio || 3500,
      b.total || 0,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [encabezados.join(';'), ...filas.map((f) => f.join(';'))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Reporte_Ventas_ModaExpress_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h2 className="fw-bold mb-1">Reporte de Ventas e Inventario</h2>
          <p className="text-muted mb-0">
            Consolidado financiero en tiempo real vía API Gateway (<code>/gw/ventas</code>)
          </p>
        </div>
        <button className="btn btn-success" onClick={exportarCSV} disabled={boletasFiltradas.length === 0}>
          Exportar Reporte CSV (Excel)
        </button>
      </div>

      {mensaje && <div className="alert alert-success">{mensaje}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {/* Tarjetas KPI */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100 bg-primary text-white">
            <div className="card-body">
              <small className="text-uppercase opacity-75">Ingresos Netos</small>
              <h3 className="fw-bold mt-1 mb-0">${metricas.recaudado.toLocaleString('es-CL')}</h3>
              <small>{metricas.validas} ventas válidas</small>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100 bg-success text-white">
            <div className="card-body">
              <small className="text-uppercase opacity-75">Ticket Promedio</small>
              <h3 className="fw-bold mt-1 mb-0">${metricas.ticketPromedio.toLocaleString('es-CL')}</h3>
              <small>Promedio por boleta</small>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100 bg-warning text-dark">
            <div className="card-body">
              <small className="text-uppercase opacity-75">Devoluciones</small>
              <h3 className="fw-bold mt-1 mb-0">{metricas.devueltas}</h3>
              <small>${metricas.montoDevuelto.toLocaleString('es-CL')} devueltos</small>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100 bg-dark text-white">
            <div className="card-body">
              <small className="text-uppercase opacity-75">Total Operaciones</small>
              <h3 className="fw-bold mt-1 mb-0">{boletasFiltradas.length}</h3>
              <small>Registros filtrados</small>
            </div>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="card shadow-sm border-0 mb-4">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-4">
              <label className="form-label fw-semibold">Filtrar por Estado</label>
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
                <option value="DEVUELTA">DEVUELTA</option>
                <option value="CANCELADA">CANCELADA</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold">Desde</label>
              <input
                type="date"
                className="form-control"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label fw-semibold">Hasta</label>
              <input
                type="date"
                className="form-control"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
              />
            </div>
            <div className="col-md-2">
              <button
                className="btn btn-outline-secondary w-100"
                onClick={() => {
                  setFiltroEstado('TODOS');
                  setFechaDesde('');
                  setFechaHasta('');
                }}
              >
                Limpiar
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabla de Ventas */}
      {cargando ? (
        <div className="text-center py-5">Cargando reporte de ventas...</div>
      ) : (
        <div className="table-responsive shadow-sm rounded">
          <table className="table table-hover align-middle mb-0 bg-white">
            <thead className="table-dark">
              <tr>
                <th>Boleta #</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Estado</th>
                <th>Total</th>
                {esAdmin && <th className="text-end">Acción Devolución</th>}
              </tr>
            </thead>
            <tbody>
              {boletasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={esAdmin ? 6 : 5} className="text-center py-4 text-muted">
                    No hay ventas registradas para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                boletasFiltradas.map((b) => (
                  <tr key={b.id}>
                    <td className="fw-bold">#{b.id}</td>
                    <td>{(b.fecha || b.fechaCreacion || '').replace('T', ' ').slice(0, 16)}</td>
                    <td>{b.usuarioNombre || b.usuario?.nombre || b.usuarioCorreo || 'Cliente'}</td>
                    <td>
                      <span
                        className={`badge ${
                          b.estado === 'DEVUELTA'
                            ? 'bg-warning text-dark'
                            : b.estado === 'CANCELADA'
                            ? 'bg-danger'
                            : b.estado === 'ENTREGADA' || b.estado === 'PAGADA'
                            ? 'bg-success'
                            : 'bg-secondary'
                        }`}
                      >
                        {b.estado}
                      </span>
                    </td>
                    <td className="fw-semibold">${Number(b.total || 0).toLocaleString('es-CL')}</td>
                    {esAdmin && (
                      <td className="text-end">
                        {b.estado !== 'DEVUELTA' && b.estado !== 'CANCELADA' ? (
                          <button
                            className="btn btn-sm btn-outline-warning text-dark"
                            onClick={() => handleDevolucion(b.id)}
                          >
                            Registrar Devolución
                          </button>
                        ) : (
                          <span className="text-muted small">Stock repuesto</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}