import { useState, useEffect } from 'react';
import { 
  Megaphone, Plus, Building2, Play, Pause, Trash2, CheckCircle2, 
  AlertCircle, Clock, Smartphone, Users, Radio, RefreshCw, Eye, Sparkles, Filter
} from 'lucide-react';
import { db } from '../firebase';
import { collection, onSnapshot, doc, updateDoc, deleteDoc, setDoc } from 'firebase/firestore';
import CreateCampaignModal from './CreateCampaignModal';
import AccountManagerModal from './AccountManagerModal';

const DEFAULT_ACCOUNTS = [
  { id: 'cob', name: 'Consultorios Odontológicos Belgrano', type: 'clinic', defaultEngine: 'zernio', color: '#10b981', icon: '🦷' },
  { id: 'comunidad', name: 'Proyectos Comunitarios & Huertas', type: 'community', defaultEngine: 'whatsapp_multigroup', color: '#6366f1', icon: '🌿' }
];

export default function CampaignManager() {
  const [campaigns, setCampaigns] = useState([]);
  const [accounts, setAccounts] = useState(DEFAULT_ACCOUNTS);
  const [selectedAccountId, setSelectedAccountId] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [viewingCampaign, setViewingCampaign] = useState(null);

  // Escuchar cuentas configuradas en Firestore
  useEffect(() => {
    const unsubAcc = onSnapshot(collection(db, 'campaign_accounts'), (snap) => {
      const list = [...DEFAULT_ACCOUNTS];
      snap.forEach(d => {
        const data = { id: d.id, ...d.data() };
        if (!list.some(a => a.id === data.id)) {
          list.push(data);
        }
      });
      setAccounts(list);
    });

    // Escuchar campañas en tiempo real
    const unsubCamp = onSnapshot(collection(db, 'campaigns'), (snap) => {
      const list = [];
      snap.forEach(d => {
        list.push({ id: d.id, ...d.data() });
      });
      // Ordenar por fecha de creación descendente
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setCampaigns(list);
    });

    return () => {
      unsubAcc();
      unsubCamp();
    };
  }, []);

  const handleStartCampaign = async (campaignId) => {
    try {
      await updateDoc(doc(db, 'campaigns', campaignId), {
        status: 'sending',
        updatedAt: Date.now()
      });
    } catch (err) {
      alert('Error al iniciar campaña: ' + err.message);
    }
  };

  const handlePauseCampaign = async (campaignId) => {
    try {
      await updateDoc(doc(db, 'campaigns', campaignId), {
        status: 'paused',
        updatedAt: Date.now()
      });
    } catch (err) {
      alert('Error al pausar campaña: ' + err.message);
    }
  };

  const handleDeleteCampaign = async (campaignId, name) => {
    if (confirm(`¿Eliminar la campaña "${name}"?`)) {
      try {
        await deleteDoc(doc(db, 'campaigns', campaignId));
        if (viewingCampaign?.id === campaignId) setViewingCampaign(null);
      } catch (err) {
        alert('Error eliminando campaña: ' + err.message);
      }
    }
  };

  // Filtrado de campañas
  const filteredCampaigns = campaigns.filter(c => {
    if (selectedAccountId !== 'all' && c.accountId !== selectedAccountId) {
      return false;
    }
    if (filterStatus === 'sending' && c.status !== 'sending') return false;
    if (filterStatus === 'completed' && c.status !== 'completed') return false;
    if (filterStatus === 'draft' && c.status !== 'draft' && c.status !== 'paused') return false;
    return true;
  });

  // Métricas globales
  const totalSent = campaigns.reduce((acc, c) => acc + (c.sentCount || 0), 0);
  const totalRecipients = campaigns.reduce((acc, c) => acc + (c.totalCount || 0), 0);
  const activeSending = campaigns.filter(c => c.status === 'sending').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
      {/* Top Bar: Selector de Cuenta & Botón Crear */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        backgroundColor: 'var(--bg-secondary, #1a1d24)',
        padding: '1.25rem 1.5rem',
        borderRadius: '14px',
        border: '1px solid var(--border, #333)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            backgroundColor: 'rgba(245, 158, 11, 0.15)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <Megaphone size={22} color="#f59e0b" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 'bold', color: 'var(--text-primary, white)' }}>
              Campañas & Difusión Masiva
            </h1>
            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary, #888)' }}>
              Envío segmentado multi-empresa: Reactivación oficial de pacientes (Zernio) y difusión comunitaria (WhatsApp Propio).
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {/* Selector de Cuenta / Empresa */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: 'var(--bg-primary, #111)', padding: '0.35rem 0.65rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
            <Building2 size={16} color="var(--accent, #6366f1)" />
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary, white)',
                fontSize: '0.82rem',
                fontWeight: '600',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="all">Todas las Cuentas ({accounts.length})</option>
              {accounts.map(acc => (
                <option key={acc.id} value={acc.id}>
                  {acc.icon || '🏢'} {acc.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setIsAccountModalOpen(true)}
            style={{
              padding: '0.55rem 0.85rem',
              backgroundColor: 'var(--bg-primary, #111)',
              border: '1px solid var(--border, #333)',
              borderRadius: '8px',
              color: 'var(--text-primary, white)',
              fontSize: '0.8rem',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
            title="Administrar o agregar nuevas cuentas/empresas"
          >
            <Building2 size={14} />
            <span>Cuentas</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            style={{
              padding: '0.55rem 1.15rem',
              backgroundColor: 'var(--accent, #6366f1)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              boxShadow: '0 4px 14px rgba(99, 102, 241, 0.35)'
            }}
          >
            <Plus size={16} />
            <span>Nueva Campaña</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div style={{ backgroundColor: 'var(--bg-secondary, #1a1d24)', border: '1px solid var(--border, #333)', borderRadius: '12px', padding: '1rem 1.25rem', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #888)', fontWeight: 'bold', textTransform: 'uppercase' }}>
            Total Campañas
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: 'white', marginTop: '0.2rem' }}>
            {campaigns.length}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#f59e0b', marginTop: '0.2rem' }}>
            {activeSending > 0 ? `🚀 ${activeSending} activas en despacho` : 'Sin campañas activas ahora'}
          </div>
        </div>

        <div style={{ backgroundColor: 'var(--bg-secondary, #1a1d24)', border: '1px solid var(--border, #333)', borderRadius: '12px', padding: '1rem 1.25rem', borderLeft: '4px solid #10b981' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #888)', fontWeight: 'bold', textTransform: 'uppercase' }}>
            Mensajes Despachados
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: '#10b981', marginTop: '0.2rem' }}>
            {totalSent}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary, #888)', marginTop: '0.2rem' }}>
            de {totalRecipients} contactos en cola
          </div>
        </div>

        <div style={{ backgroundColor: 'var(--bg-secondary, #1a1d24)', border: '1px solid var(--border, #333)', borderRadius: '12px', padding: '1rem 1.25rem', borderLeft: '4px solid #6366f1' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #888)', fontWeight: 'bold', textTransform: 'uppercase' }}>
            Cuentas Activas
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: '#818cf8', marginTop: '0.2rem' }}>
            {accounts.length}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary, #888)', marginTop: '0.2rem' }}>
            COB, Comunidad & Empresas
          </div>
        </div>
      </div>

      {/* Filter Chips */}
      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginRight: '0.2rem' }}>
          <Filter size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
          Filtrar:
        </span>
        {[
          { id: 'all', label: `Todas (${campaigns.length})` },
          { id: 'sending', label: `Enviando (${campaigns.filter(c => c.status === 'sending').length})` },
          { id: 'completed', label: `Completadas (${campaigns.filter(c => c.status === 'completed').length})` },
          { id: 'draft', label: `Borradores / Pausadas (${campaigns.filter(c => c.status === 'draft' || c.status === 'paused').length})` }
        ].map(f => (
          <button
            key={f.id}
            onClick={() => setFilterStatus(f.id)}
            style={{
              padding: '0.35rem 0.75rem',
              borderRadius: '20px',
              border: filterStatus === f.id ? '1px solid var(--accent, #6366f1)' : '1px solid var(--border, #333)',
              backgroundColor: filterStatus === f.id ? 'rgba(99, 102, 241, 0.15)' : 'var(--bg-secondary, #1a1d24)',
              color: filterStatus === f.id ? 'var(--accent, #818cf8)' : 'var(--text-secondary)',
              fontSize: '0.75rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Lista de Campañas */}
      {filteredCampaigns.length === 0 ? (
        <div style={{
          backgroundColor: 'var(--bg-secondary, #1a1d24)',
          border: '1px dashed var(--border, #333)',
          borderRadius: '14px',
          padding: '3rem',
          textAlign: 'center',
          color: 'var(--text-secondary)'
        }}>
          <Megaphone size={36} color="var(--border)" style={{ marginBottom: '0.75rem' }} />
          <h3 style={{ margin: '0 0 0.4rem', color: 'white', fontSize: '1.1rem' }}>No hay campañas en esta vista</h3>
          <p style={{ margin: 0, fontSize: '0.85rem' }}>
            Crea tu primera campaña para reactivar pacientes antiguos o difundir proyectos comunitarios.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            style={{
              marginTop: '1rem',
              padding: '0.55rem 1.25rem',
              backgroundColor: 'var(--accent, #6366f1)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontWeight: 'bold',
              fontSize: '0.85rem',
              cursor: 'pointer'
            }}
          >
            + Crear Primera Campaña
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: '1.25rem' }}>
          {filteredCampaigns.map(camp => {
            const pct = camp.totalCount > 0 ? Math.round(((camp.sentCount || 0) / camp.totalCount) * 100) : 0;
            const isSending = camp.status === 'sending';
            const isCompleted = camp.status === 'completed';
            const isPaused = camp.status === 'paused';

            return (
              <div key={camp.id} style={{
                backgroundColor: 'var(--bg-secondary, #1a1d24)',
                border: isSending ? '2px solid #10b981' : '1px solid var(--border, #333)',
                borderRadius: '14px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1rem',
                boxShadow: isSending ? '0 0 16px rgba(16, 185, 129, 0.2)' : 'none'
              }}>
                <div>
                  {/* Top Bar de la Tarjeta */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.65rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 'bold',
                        padding: '2px 8px',
                        borderRadius: '6px',
                        backgroundColor: `${camp.accountColor || '#6366f1'}22`,
                        color: camp.accountColor || '#818cf8',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}>
                        <span>{camp.accountIcon || '🏢'}</span>
                        <span>{camp.accountName || 'Cuenta'}</span>
                      </span>
                    </div>

                    <span style={{
                      fontSize: '0.7rem',
                      fontWeight: 'bold',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      backgroundColor: isSending ? 'rgba(16, 185, 129, 0.2)' : isCompleted ? 'rgba(59, 130, 246, 0.2)' : 'rgba(255, 255, 255, 0.08)',
                      color: isSending ? '#10b981' : isCompleted ? '#3b82f6' : 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      {isSending && <RefreshCw size={10} className="spin" />}
                      {isSending ? 'Enviando...' : isCompleted ? 'Completada' : isPaused ? 'Pausada' : 'Borrador'}
                    </span>
                  </div>

                  <h3 style={{ margin: '0 0 0.4rem', fontSize: '1.05rem', color: 'white', fontWeight: 'bold' }}>
                    {camp.name}
                  </h3>

                  {/* Badges de Motor */}
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                    <span style={{
                      fontSize: '0.68rem',
                      fontWeight: '600',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      backgroundColor: camp.engine === 'zernio' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(99, 102, 241, 0.15)',
                      color: camp.engine === 'zernio' ? '#10b981' : '#818cf8',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px'
                    }}>
                      {camp.engine === 'zernio' ? <Radio size={11} /> : camp.engine === 'whatsapp_multigroup' ? <Users size={11} /> : <Smartphone size={11} />}
                      {camp.engine === 'zernio' ? 'Meta Cloud (Oficial)' : camp.engine === 'whatsapp_multigroup' ? 'WhatsApp Multigrupo' : `WhatsApp Goteo (${camp.dripIntervalSeconds || 10}s)`}
                    </span>

                    <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', padding: '2px 6px' }}>
                      👥 {camp.totalCount || 0} destinatarios
                    </span>
                  </div>

                  {/* Texto de Mensaje Preview */}
                  <div style={{
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary, #aaa)',
                    backgroundColor: 'var(--bg-primary, #111)',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    lineHeight: '1.4',
                    maxHeight: '60px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    border: '1px solid rgba(255,255,255,0.05)'
                  }}>
                    "{camp.messageTemplate}"
                  </div>

                  {/* Barra de Progreso */}
                  <div style={{ marginTop: '0.85rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: '3px' }}>
                      <span>Progreso: {camp.sentCount || 0} de {camp.totalCount || 0}</span>
                      <strong style={{ color: isCompleted ? '#10b981' : 'white' }}>{pct}%</strong>
                    </div>
                    <div style={{ width: '100%', height: '6px', borderRadius: '4px', backgroundColor: 'var(--bg-primary)', overflow: 'hidden' }}>
                      <div style={{
                        width: `${pct}%`,
                        height: '100%',
                        backgroundColor: isCompleted ? '#10b981' : isSending ? '#f59e0b' : '#6366f1',
                        transition: 'width 0.3s'
                      }} />
                    </div>
                  </div>
                </div>

                {/* Botones de Acción */}
                <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid var(--border, #333)', paddingTop: '0.85rem' }}>
                  {isSending ? (
                    <button
                      type="button"
                      onClick={() => handlePauseCampaign(camp.id)}
                      style={{
                        flex: 1,
                        padding: '0.5rem',
                        backgroundColor: 'rgba(245, 158, 11, 0.15)',
                        border: '1px solid #f59e0b',
                        borderRadius: '8px',
                        color: '#f59e0b',
                        fontWeight: 'bold',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.3rem'
                      }}
                    >
                      <Pause size={14} />
                      Pausar Envío
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartCampaign(camp.id)}
                      disabled={isCompleted}
                      style={{
                        flex: 1,
                        padding: '0.5rem',
                        backgroundColor: isCompleted ? 'rgba(255,255,255,0.05)' : '#10b981',
                        border: 'none',
                        borderRadius: '8px',
                        color: isCompleted ? 'var(--text-secondary)' : 'white',
                        fontWeight: 'bold',
                        fontSize: '0.78rem',
                        cursor: isCompleted ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.3rem'
                      }}
                    >
                      <Play size={14} />
                      {isCompleted ? 'Completado' : isPaused ? 'Reanudar Envío' : 'Iniciar Envío'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setViewingCampaign(camp)}
                    style={{
                      padding: '0.5rem 0.75rem',
                      backgroundColor: 'var(--bg-primary, #111)',
                      border: '1px solid var(--border, #333)',
                      borderRadius: '8px',
                      color: 'var(--text-primary, white)',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}
                    title="Ver lista de destinatarios y logs"
                  >
                    <Eye size={14} />
                    <span>Ver</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteCampaign(camp.id, camp.name)}
                    style={{
                      padding: '0.5rem 0.65rem',
                      backgroundColor: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: '8px',
                      color: '#ef4444',
                      cursor: 'pointer'
                    }}
                    title="Eliminar campaña"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Detalle de Campaña / Logs */}
      {viewingCampaign && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0,0,0,0.8)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div style={{
            backgroundColor: 'var(--bg-secondary, #1a1d24)',
            border: '1px solid var(--border, #333)',
            borderRadius: '16px',
            maxWidth: '650px',
            width: '100%',
            maxHeight: '85vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 20px 50px rgba(0,0,0,0.6)'
          }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'white', fontWeight: 'bold' }}>
                  {viewingCampaign.name}
                </h3>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {viewingCampaign.sentCount || 0} enviados • {viewingCampaign.failedCount || 0} fallidos • {viewingCampaign.totalCount || 0} total
                </div>
              </div>
              <button onClick={() => setViewingCampaign(null)} style={{ background: 'none', border: 'none', color: 'gray', cursor: 'pointer' }}>
                ✕
              </button>
            </div>

            <div style={{ padding: '1.25rem 1.5rem', flex: 1, overflowY: 'auto' }}>
              <div style={{ marginBottom: '1rem', fontSize: '0.82rem', color: 'var(--text-secondary)', backgroundColor: 'var(--bg-primary)', padding: '0.75rem', borderRadius: '8px' }}>
                <strong style={{ color: 'white', display: 'block', marginBottom: '4px' }}>Plantilla de Mensaje:</strong>
                "{viewingCampaign.messageTemplate}"
              </div>

              <div style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'white', marginBottom: '0.5rem' }}>
                Destinatarios ({viewingCampaign.recipients?.length || 0}):
              </div>

              <div style={{ maxHeight: '350px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px' }}>
                <table style={{ width: '100%', fontSize: '0.78rem', textAlign: 'left', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-primary)', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border)' }}>
                      <th style={{ padding: '8px' }}>Destinatario</th>
                      <th style={{ padding: '8px' }}>Teléfono / ID</th>
                      <th style={{ padding: '8px' }}>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(viewingCampaign.recipients || []).map((r, i) => (
                      <tr key={r.id || i} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                        <td style={{ padding: '8px', color: 'white' }}>{r.name}</td>
                        <td style={{ padding: '8px', color: '#38bdf8', fontFamily: 'monospace' }}>{r.phone}</td>
                        <td style={{ padding: '8px' }}>
                          <span style={{
                            fontSize: '0.7rem',
                            fontWeight: 'bold',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: r.status === 'sent' ? 'rgba(16, 185, 129, 0.15)' : r.status === 'failed' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255, 255, 255, 0.08)',
                            color: r.status === 'sent' ? '#10b981' : r.status === 'failed' ? '#ef4444' : 'var(--text-secondary)'
                          }}>
                            {r.status === 'sent' ? '✓ Enviado' : r.status === 'failed' ? '✕ Error' : '⏳ Pendiente'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setViewingCampaign(null)}
                style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: 'transparent', color: 'white', cursor: 'pointer' }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modales de Creación y Cuentas */}
      <CreateCampaignModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        accounts={accounts}
        initialAccountId={selectedAccountId === 'all' ? 'cob' : selectedAccountId}
        onCampaignCreated={() => {}}
      />

      <AccountManagerModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        accounts={accounts}
        onAccountSelect={(id) => setSelectedAccountId(id)}
      />
    </div>
  );
}
