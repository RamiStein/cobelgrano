import { useState } from 'react';
import { X, Plus, Trash2, Building2, Check, Sparkles } from 'lucide-react';
import { db } from '../firebase';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';

export default function AccountManagerModal({ isOpen, onClose, accounts = [], onAccountSelect }) {
  const [name, setName] = useState('');
  const [type, setType] = useState('business'); // 'business' | 'community' | 'personal'
  const [defaultEngine, setDefaultEngine] = useState('zernio'); // 'zernio' | 'whatsapp_direct_drip' | 'whatsapp_multigroup'
  const [color, setColor] = useState('#10b981');
  const [icon, setIcon] = useState('🦷');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    try {
      const id = 'acc_' + Date.now();
      await setDoc(doc(db, 'campaign_accounts', id), {
        id,
        name: name.trim(),
        type,
        defaultEngine,
        color,
        icon: icon || '🏢',
        createdAt: Date.now()
      });
      setName('');
      if (onAccountSelect) onAccountSelect(id);
      onClose();
    } catch (err) {
      alert('Error creando cuenta: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, accName) => {
    if (id === 'cob' || id === 'comunidad') {
      alert('Las cuentas principales predeterminadas no se pueden eliminar.');
      return;
    }
    if (confirm(`¿Eliminar la cuenta "${accName}"?`)) {
      try {
        await deleteDoc(doc(db, 'campaign_accounts', id));
      } catch (err) {
        alert('Error eliminando cuenta: ' + err.message);
      }
    }
  };

  const presetIcons = ['🦷', '🌿', '🏥', '🏪', '📣', '🚀', '🎨', '💼', '🤝', '📚'];
  const presetColors = ['#10b981', '#6366f1', '#e1306c', '#f59e0b', '#3b82f6', '#8b5cf6', '#14b8a6', '#ec4899'];

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.75)',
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
        maxWidth: '560px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        padding: '1.75rem',
        boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Building2 size={24} color="var(--accent, #6366f1)" />
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--text-primary, white)' }}>
              Administrar Cuentas & Proyectos
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-secondary, #888)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #aaa)', marginBottom: '1.25rem', lineHeight: '1.4' }}>
          Crea perfiles separados para cada empresa, cliente o proyecto comunitario. Cada cuenta gestiona sus propias campañas, listas de contactos y canales de salida.
        </p>

        {/* Lista de cuentas existentes */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 'bold', color: 'var(--text-secondary, #888)', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.5px' }}>
            Cuentas Activas ({accounts.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {accounts.map(acc => (
              <div key={acc.id} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.6rem 0.85rem',
                backgroundColor: 'var(--bg-primary, #111)',
                border: `1px solid ${acc.color || 'var(--border)'}44`,
                borderRadius: '8px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <span style={{ fontSize: '1.3rem' }}>{acc.icon || '🏢'}</span>
                  <div>
                    <div style={{ fontWeight: '600', fontSize: '0.9rem', color: 'var(--text-primary, white)' }}>
                      {acc.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary, #888)', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <span style={{ color: acc.color, fontWeight: 'bold' }}>
                        {acc.defaultEngine === 'zernio' ? 'Meta Cloud (Oficial)' : acc.defaultEngine === 'whatsapp_multigroup' ? 'WhatsApp Multigrupo' : 'WhatsApp Goteo 1 a 1'}
                      </span>
                      <span>•</span>
                      <span>{acc.type === 'clinic' ? 'Clínica' : acc.type === 'community' ? 'Comunitario' : 'Empresa'}</span>
                    </div>
                  </div>
                </div>

                {acc.id !== 'cob' && acc.id !== 'comunidad' && (
                  <button
                    onClick={() => handleDelete(acc.id, acc.name)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#ef4444',
                      cursor: 'pointer',
                      padding: '4px',
                      borderRadius: '4px'
                    }}
                    title="Eliminar cuenta"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Formulario para crear nueva cuenta */}
        <div style={{
          backgroundColor: 'var(--bg-primary, #111)',
          padding: '1.25rem',
          borderRadius: '12px',
          border: '1px solid var(--border, #333)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.85rem', color: 'var(--accent, #6366f1)', fontWeight: 'bold', fontSize: '0.9rem' }}>
            <Plus size={16} />
            <span>Crear Nueva Cuenta / Empresa</span>
          </div>

          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', display: 'block', marginBottom: '0.3rem' }}>
                Nombre del Proyecto o Empresa:
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Odontología Belgrano, Bioferia Talar, Taller Permacultura..."
                required
                style={{
                  width: '100%',
                  padding: '0.6rem 0.8rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border, #333)',
                  backgroundColor: 'var(--bg-secondary, #1e222b)',
                  color: 'var(--text-primary, white)',
                  fontSize: '0.85rem'
                }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', display: 'block', marginBottom: '0.3rem' }}>
                  Tipo de Proyecto:
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.6rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border, #333)',
                    backgroundColor: 'var(--bg-secondary, #1e222b)',
                    color: 'var(--text-primary, white)',
                    fontSize: '0.82rem'
                  }}
                >
                  <option value="business">Empresa / Negocio</option>
                  <option value="clinic">Clínica / Salud</option>
                  <option value="community">Proyecto Comunitario</option>
                  <option value="personal">Personal / Familia</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', display: 'block', marginBottom: '0.3rem' }}>
                  Motor Predeterminado:
                </label>
                <select
                  value={defaultEngine}
                  onChange={(e) => setDefaultEngine(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.6rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border, #333)',
                    backgroundColor: 'var(--bg-secondary, #1e222b)',
                    color: 'var(--text-primary, white)',
                    fontSize: '0.82rem'
                  }}
                >
                  <option value="zernio">Meta Cloud (Zernio)</option>
                  <option value="whatsapp_multigroup">WhatsApp Multigrupo</option>
                  <option value="whatsapp_direct_drip">WhatsApp Goteo 1 a 1</option>
                </select>
              </div>
            </div>

            {/* Selector de Icono y Color */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', display: 'block', marginBottom: '0.3rem' }}>
                  Icono:
                </label>
                <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                  {presetIcons.map(ic => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setIcon(ic)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: icon === ic ? '2px solid var(--accent, #6366f1)' : '1px solid var(--border, #333)',
                        backgroundColor: icon === ic ? 'rgba(99, 102, 241, 0.2)' : 'transparent',
                        cursor: 'pointer',
                        fontSize: '1rem'
                      }}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', display: 'block', marginBottom: '0.3rem' }}>
                  Color Distintivo:
                </label>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                  {presetColors.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      style={{
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        backgroundColor: c,
                        border: color === c ? '2px solid white' : 'none',
                        cursor: 'pointer',
                        boxShadow: color === c ? '0 0 6px rgba(255,255,255,0.6)' : 'none'
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !name.trim()}
              style={{
                marginTop: '0.5rem',
                padding: '0.7rem',
                backgroundColor: 'var(--accent, #6366f1)',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                fontSize: '0.85rem'
              }}
            >
              <Check size={16} />
              {loading ? 'Guardando...' : 'Guardar Cuenta'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
