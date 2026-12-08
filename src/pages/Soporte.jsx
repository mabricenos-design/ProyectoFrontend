import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { soporteService } from '../services/soporteService';

export const Soporte = () => {
  const { usuario, rol, estaAutenticado } = useAuth();
  const esAdmin = rol === 'ADMIN' || rol === 'SOPORTE';
  const [tickets, setTickets] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });
  const [tipo, setTipo] = useState('CONSULTA');
  const [prioridad, setPrioridad] = useState('MEDIA');
  const [boletaId, setBoletaId] = useState('');
  const [asunto, setAsunto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [respuestas, setRespuestas] = useState({});
  const [estadosEdit, setEstadosEdit] = useState({});

  const emailUsuario = usuario?.email || usuario?.correo || '';
  const nombreUsuario = usuario?.nombre || 'Cliente ModaExpress';

  const cargarTickets = useCallback(async () => {
    try {
      setCargando(true);
      const data = esAdmin
        ? await soporteService.listarTodos()
        : emailUsuario ? await soporteService.listarMisTickets(emailUsuario) : [];
      setTickets(Array.isArray(data) ? data : []);
    } catch {
      setMensaje({ tipo: 'danger', texto: 'No se pudo conectar con Soporte (8092). Reinicia el Gateway.' });
    } finally {
      setCargando(false);
    }
  }, [esAdmin, emailUsuario]);

  useEffect(() => { cargarTickets(); }, [cargarTickets]);

  const handleCrearTicket = async (e) => {
    e.preventDefault();
    if (!estaAutenticado || !emailUsuario) {
      setMensaje({ tipo: 'warning', texto: 'Inicia sesión para registrar un ticket.' });
      return;
    }
    try {
      setEnviando(true);
      const creado = await soporteService.crear({
        usuarioEmail: emailUsuario, usuarioNombre: nombreUsuario,
        boletaId: boletaId ? Number(boletaId) : null,
        tipo, prioridad, asunto: asunto.trim(), descripcion: descripcion.trim(),
      });
      setMensaje({ tipo: 'success', texto: `Ticket ${creado.codigo} creado correctamente.` });
      setAsunto(''); setDescripcion(''); setBoletaId('');
      await cargarTickets();
    } catch (err) {
      setMensaje({ tipo: 'danger', texto: err.response?.data?.message || 'Error al crear ticket.' });
    } finally {
      setEnviando(false);
    }
  };

  const handleResponder = async (id) => {
    const texto = (respuestas[id] || '').trim();
    if (!texto) return;
    try {
      await soporteService.responder(id, texto, estadosEdit[id] || 'RESUELTO');
      setMensaje({ tipo: 'success', texto: 'Respuesta guardada.' });
      await cargarTickets();
    } catch {
      setMensaje({ tipo: 'danger', texto: 'Error al responder.' });
    }
  };

  const badgeEstado = (e) => e === 'ABIERTO' ? 'bg-warning text-dark' : e === 'EN_PROCESO' ? 'bg-info text-dark' : e === 'RESUELTO' ? 'bg-success' : 'bg-secondary';

  return (
    <main className="container my-5">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-0">Centro de Soporte y Reclamos</h2>
          <p className="text-muted small mb-0">{esAdmin ? 'Gestión de tickets de clientes' : 'Abre una solicitud o reclamo sobre tu pedido'}</p>
        </div>
        <button className="btn btn-outline-dark btn-sm" onClick={cargarTickets}>Actualizar</button>
      </div>
      {mensaje.texto && <div className={`alert alert-${mensaje.tipo}`}>{mensaje.texto}</div>}
      <div className="row g-4">
        {!esAdmin && (
          <div className="col-lg-5">
            <div className="card border-0 shadow-sm p-4">
              <h5 className="fw-bold border-bottom pb-2 mb-3">Nuevo Ticket / Reclamo</h5>
              <form onSubmit={handleCrearTicket}>
                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <label className="form-label fw-bold small">Tipo</label>
                    <select className="form-select form-select-sm" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                      <option value="CONSULTA">Consulta</option>
                      <option value="RECLAMO">Reclamo</option>
                      <option value="GARANTIA">Garantía</option>
                      <option value="CAMBIO">Cambio</option>
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label fw-bold small">Prioridad</label>
                    <select className="form-select form-select-sm" value={prioridad} onChange={(e) => setPrioridad(e.target.value)}>
                      <option value="BAJA">Baja</option>
                      <option value="MEDIA">Media</option>
                      <option value="ALTA">Alta</option>
                    </select>
                  </div>
                </div>
                <div className="mb-2">
                  <label className="form-label fw-bold small">N° Boleta (opcional)</label>
                  <input type="number" className="form-control form-control-sm" value={boletaId} onChange={(e) => setBoletaId(e.target.value)} />
                </div>
                <div className="mb-2">
                  <label className="form-label fw-bold small">Asunto</label>
                  <input type="text" className="form-control form-control-sm" value={asunto} onChange={(e) => setAsunto(e.target.value)} required />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-bold small">Detalle</label>
                  <textarea rows="3" className="form-control form-control-sm" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} required />
                </div>
                <button type="submit" className="btn btn-dark w-100 fw-bold" disabled={enviando}>{enviando ? 'Enviando...' : 'Enviar Ticket'}</button>
              </form>
            </div>
          </div>
        )}
        <div className={esAdmin ? 'col-12' : 'col-lg-7'}>
          <div className="card border-0 shadow-sm p-4">
            <h5 className="fw-bold border-bottom pb-2 mb-3">{esAdmin ? `Tickets (${tickets.length})` : `Mis Solicitudes (${tickets.length})`}</h5>
            {cargando ? <p className="text-muted">Cargando...</p> : tickets.length === 0 ? <p className="text-muted mb-0">Sin tickets registrados.</p> : (
              <div className="d-flex flex-column gap-3">
                {tickets.map((t) => (
                  <div key={t.id} className="border rounded p-3 bg-light">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <div>
                        <span className="badge bg-dark me-2">{t.codigo}</span>
                        <span className="badge bg-secondary me-2">{t.tipo}</span>
                        <span className={`badge ${badgeEstado(t.estado)}`}>{t.estado}</span>
                        {t.boletaId && <span className="badge text-dark border ms-2">Boleta #{t.boletaId}</span>}
                      </div>
                      <small className="text-muted">Prioridad: <strong>{t.prioridad}</strong></small>
                    </div>
                    <h6 className="fw-bold mb-1">{t.asunto}</h6>
                    {esAdmin && <div className="text-muted small mb-1">Cliente: <strong>{t.usuarioNombre}</strong> ({t.usuarioEmail})</div>}
                    <p className="small mb-2">{t.descripcion}</p>
                    {t.respuestaAdmin && <div className="alert alert-success py-2 px-3 small mb-2"><strong>Respuesta:</strong> {t.respuestaAdmin}</div>}
                    {esAdmin && t.estado !== 'CERRADO' && (
                      <div className="input-group input-group-sm mt-2">
                        <input type="text" className="form-control" placeholder="Respuesta para el cliente..." value={respuestas[t.id] ?? t.respuestaAdmin ?? ''} onChange={(e) => setRespuestas((p) => ({ ...p, [t.id]: e.target.value }))} />
                        <select className="form-select" style={{ maxWidth: '130px' }} value={estadosEdit[t.id] || 'RESUELTO'} onChange={(e) => setEstadosEdit((p) => ({ ...p, [t.id]: e.target.value }))}>
                          <option value="EN_PROCESO">En Proceso</option>
                          <option value="RESUELTO">Resuelto</option>
                          <option value="CERRADO">Cerrado</option>
                        </select>
                        <button type="button" className="btn btn-dark fw-bold" onClick={() => handleResponder(t.id)}>Responder</button>
                      </div>
                    )}
                    {!esAdmin && t.estado === 'RESUELTO' && (
                      <button type="button" className="btn btn-outline-secondary btn-sm" onClick={async () => { await soporteService.cerrar(t.id); cargarTickets(); }}>Cerrar ticket</button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};