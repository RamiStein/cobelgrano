import { useState, useEffect } from 'react';
import { 
  X, Check, ChevronRight, ChevronLeft, Upload, Users, MessageSquare, 
  Sparkles, Radio, Smartphone, AlertCircle, FileText, CheckSquare, Square
} from 'lucide-react';
import { db } from '../firebase';
import { collection, addDoc, getDocs, query, where } from 'firebase/firestore';

export default function CreateCampaignModal({ isOpen, onClose, accounts = [], initialAccountId = 'cob', onCampaignCreated }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState(initialAccountId);
  const [engine, setEngine] = useState('zernio'); // 'zernio' | 'whatsapp_multigroup' | 'whatsapp_direct_drip'
  const [dripIntervalSeconds, setDripIntervalSeconds] = useState(10);

  // Audiencia / Destinatarios
  const [audienceMode, setAudienceMode] = useState('paste'); // 'paste' | 'file' | 'groups' | 'crm'
  const [rawText, setRawText] = useState('');
  const [parsedRecipients, setParsedRecipients] = useState([]);
  const [crmContacts, setCrmContacts] = useState([]);
  const [selectedCrmIds, setSelectedCrmIds] = useState(new Set());
  const [groups, setGroups] = useState([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState(new Set());
  const [groupSearch, setGroupSearch] = useState('');

  // Mensaje
  const [messageTemplate, setMessageTemplate] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialAccountId) {
      setAccountId(initialAccountId);
      const acc = accounts.find(a => a.id === initialAccountId);
      if (acc && acc.defaultEngine) {
        setEngine(acc.defaultEngine);
      }
    }
  }, [initialAccountId, accounts]);

  // Cargar grupos de WhatsApp y contactos del CRM
  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      try {
        const snap = await getDocs(collection(db, 'contacts'));
        const allContacts = [];
        const allGroups = [];

        snap.forEach(d => {
          const data = { id: d.id, ...d.data() };
          if (data.isGroup || d.id.includes('@g.us')) {
            allGroups.push(data);
          } else {
            allContacts.push(data);
          }
        });

        setGroups(allGroups);
        setCrmContacts(allContacts);
      } catch (err) {
        console.error('Error cargando contactos:', err);
      }
    };

    loadData();
  }, [isOpen]);

  if (!isOpen) return null;

  const currentAccount = accounts.find(a => a.id === accountId) || accounts[0] || { name: 'Cuenta', color: '#10b981', icon: '🏢' };

  // Parsear texto pegado o CSV
  const parseRawInput = (text) => {
    setRawText(text);
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    const list = [];

    lines.forEach((line, idx) => {
      // Ignorar cabecera si existe
      if (idx === 0 && (line.toLowerCase().includes('nombre') || line.toLowerCase().includes('telefono'))) {
        return;
      }

      // Separadores: coma, punto y coma, tabulador o barra vertical
      let parts = [];
      if (line.includes('\t')) parts = line.split('\t');
      else if (line.includes(';')) parts = line.split(';');
      else if (line.includes(',')) parts = line.split(',');
      else parts = [line];

      parts = parts.map(p => p.trim());

      let name = '';
      let phone = '';
      let extra = '';

      if (parts.length === 1) {
        phone = parts[0];
      } else if (parts.length === 2) {
        // Detectar cuál es teléfono (contiene solo dígitos y +)
        if (parts[0].replace(/\D/g, '').length >= 8 && parts[1].replace(/\D/g, '').length < 8) {
          phone = parts[0];
          name = parts[1];
        } else {
          name = parts[0];
          phone = parts[1];
        }
      } else {
        name = parts[0];
        phone = parts[1];
        extra = parts.slice(2).join(' - ');
      }

      const cleanPhone = phone.replace(/[^0-9]/g, '');
      if (cleanPhone.length >= 8) {
        list.push({
          id: `rec_${idx}_${cleanPhone}`,
          name: name || 'Paciente / Contacto',
          phone: cleanPhone,
          extra: extra || '',
          status: 'pending'
        });
      }
    });

    setParsedRecipients(list);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target.result;
      parseRawInput(content);
    };
    reader.readAsText(file);
  };

  const handleToggleGroup = (gId) => {
    const next = new Set(selectedGroupIds);
    if (next.has(gId)) next.delete(gId);
    else next.add(gId);
    setSelectedGroupIds(next);

    // Actualizar lista de destinatarios con los grupos seleccionados
    const list = Array.from(next).map(id => {
      const grp = groups.find(g => g.id === id);
      return {
        id: `grp_${id}`,
        name: grp?.name || 'Grupo de WhatsApp',
        phone: id, // ID del grupo
        extra: 'Grupo Comunitario',
        status: 'pending'
      };
    });
    setParsedRecipients(list);
  };

  const handleSelectAllGroups = () => {
    if (selectedGroupIds.size === groups.length) {
      setSelectedGroupIds(new Set());
      setParsedRecipients([]);
    } else {
      const allIds = new Set(groups.map(g => g.id));
      setSelectedGroupIds(allIds);
      const list = groups.map(grp => ({
        id: `grp_${grp.id}`,
        name: grp.name || 'Grupo de WhatsApp',
        phone: grp.id,
        extra: 'Grupo Comunitario',
        status: 'pending'
      }));
      setParsedRecipients(list);
    }
  };

  const handleToggleCrmContact = (cId) => {
    const next = new Set(selectedCrmIds);
    if (next.has(cId)) next.delete(cId);
    else next.add(cId);
    setSelectedCrmIds(next);

    const list = Array.from(next).map(id => {
      const c = crmContacts.find(item => item.id === id);
      return {
        id: `crm_${id}`,
        name: c?.name || c?.pushname || 'Paciente',
        phone: (c?.number || c?.id || '').replace(/[^0-9]/g, ''),
        extra: c?.tag || '',
        status: 'pending'
      };
    });
    setParsedRecipients(list);
  };

  const handleInsertVariable = (varName) => {
    setMessageTemplate(prev => prev + ` {${varName}} `);
  };

  // Plantillas Rápidas Predefinidas
  const applyPreset = (presetType) => {
    if (presetType === 'control_dental') {
      setName('Reactivación Control Anual COB');
      setMessageTemplate('¡Hola {nombre}! Te escribimos de Consultorios Odontológicos Belgrano (COB). Ya pasaron más de 6 meses desde tu última consulta y queríamos recordarte la importancia de realizar una revisión preventiva. ¿Te gustaría que te reservemos un turno para esta semana?');
    } else if (presetType === 'presupuesto') {
      setName('Seguimiento Presupuesto Dental');
      setMessageTemplate('Hola {nombre}, desde COB te contactamos para saber si tuviste oportunidad de evaluar el plan de tratamiento de {dato}. Este mes contamos con facilidades de pago en cuotas. ¿Deseas coordinar para iniciarlo?');
    } else if (presetType === 'comunidad_evento') {
      setName('Convocatoria Taller / Feria');
      setMessageTemplate('¡Hola a todos! 🌿 Les avisamos que este sábado tendremos jornada de siembra y feria comunitaria desde las 10:30hs. Habrá intercambio de semillas y puestos locales. ¡Los esperamos para compartir!');
    } else if (presetType === 'comunidad_directo') {
      setName('Aviso Vecinos');
      setMessageTemplate('Hola {nombre}! Te paso la info de las próximas actividades de la huerta y los pedidos de la semana. Cualquier duda me avisas por acá. ¡Un abrazo!');
    }
  };

  const handleSaveCampaign = async (status = 'draft') => {
    if (!name.trim()) {
      alert('Por favor ingresa un nombre para la campaña.');
      return;
    }
    if (parsedRecipients.length === 0) {
      alert('Debes agregar al menos un destinatario válido.');
      return;
    }
    if (!messageTemplate.trim()) {
      alert('El texto del mensaje no puede estar vacío.');
      return;
    }

    setLoading(true);
    try {
      const campaignData = {
        name: name.trim(),
        accountId: accountId,
        accountName: currentAccount.name,
        accountIcon: currentAccount.icon || '🏢',
        accountColor: currentAccount.color || '#10b981',
        engine: engine,
        dripIntervalSeconds: engine === 'whatsapp_direct_drip' ? Number(dripIntervalSeconds) || 10 : 1,
        messageTemplate: messageTemplate.trim(),
        recipients: parsedRecipients,
        totalCount: parsedRecipients.length,
        sentCount: 0,
        failedCount: 0,
        status: status, // 'draft' | 'sending'
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      const docRef = await addDoc(collection(db, 'campaigns'), campaignData);
      if (onCampaignCreated) onCampaignCreated({ id: docRef.id, ...campaignData });
      onClose();
    } catch (err) {
      alert('Error guardando campaña: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredGroups = groups.filter(g => 
    (g.name || '').toLowerCase().includes(groupSearch.toLowerCase())
  );

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: '1rem'
    }}>
      <div style={{
        backgroundColor: 'var(--bg-secondary, #1a1d24)',
        border: '1px solid var(--border, #333)',
        borderRadius: '18px',
        maxWidth: '720px',
        width: '100%',
        maxHeight: '92vh',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 24px 60px rgba(0,0,0,0.6)'
      }}>
        {/* Top Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid var(--border, #333)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--text-primary, white)' }}>
              Nueva Campaña de Difusión
            </h2>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #888)', marginTop: '2px' }}>
              Paso {step} de 3 • {step === 1 ? 'Cuenta y Motor de Salida' : step === 2 ? 'Audiencia y Destinatarios' : 'Mensaje y Despacho'}
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-secondary, #888)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        {/* Wizard Body */}
        <div style={{ padding: '1.5rem', flex: 1, overflowY: 'auto' }}>
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Nombre de la Campaña */}
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary, white)', display: 'block', marginBottom: '0.4rem' }}>
                  Nombre de la Campaña:
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Reactivación Pacientes Semestre 2, Taller de Huerta, Aviso Comunitario..."
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border, #333)',
                    backgroundColor: 'var(--bg-primary, #111)',
                    color: 'var(--text-primary, white)',
                    fontSize: '0.9rem'
                  }}
                />
              </div>

              {/* Selector de Cuenta / Empresa */}
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary, white)', display: 'block', marginBottom: '0.4rem' }}>
                  Cuenta / Empresa Asignada:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.65rem' }}>
                  {accounts.map(acc => (
                    <div
                      key={acc.id}
                      onClick={() => {
                        setAccountId(acc.id);
                        if (acc.defaultEngine) setEngine(acc.defaultEngine);
                      }}
                      style={{
                        padding: '0.75rem',
                        borderRadius: '10px',
                        border: accountId === acc.id ? `2px solid ${acc.color || '#6366f1'}` : '1px solid var(--border, #333)',
                        backgroundColor: accountId === acc.id ? 'rgba(99, 102, 241, 0.12)' : 'var(--bg-primary, #111)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.65rem'
                      }}
                    >
                      <span style={{ fontSize: '1.4rem' }}>{acc.icon || '🏢'}</span>
                      <div style={{ overflow: 'hidden' }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 'bold', color: 'var(--text-primary, white)', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {acc.name}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: acc.color, fontWeight: '600' }}>
                          {acc.type === 'clinic' ? 'Clínica Dental' : acc.type === 'community' ? 'Comunidad' : 'Negocio'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Selector de Motor de Salida */}
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary, white)', display: 'block', marginBottom: '0.4rem' }}>
                  Seleccionar Motor de Envío (Delivery Engine):
                </label>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {/* Motor 1: Meta Cloud API / Zernio */}
                  <div
                    onClick={() => setEngine('zernio')}
                    style={{
                      padding: '1rem',
                      borderRadius: '12px',
                      border: engine === 'zernio' ? '2px solid #10b981' : '1px solid var(--border, #333)',
                      backgroundColor: engine === 'zernio' ? 'rgba(16, 185, 129, 0.12)' : 'var(--bg-primary, #111)',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Radio size={20} color="#10b981" />
                        <strong style={{ fontSize: '0.95rem', color: 'white' }}>Meta Cloud API (Zernio) - Canal Oficial</strong>
                      </div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 'bold', padding: '2px 8px', borderRadius: '4px', backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#10b981' }}>
                        0% Riesgo de Baneo
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', lineHeight: '1.4' }}>
                      Recomendado para <strong>pacientes, clientes formales y reactivación médica</strong>. Envío masivo de alta velocidad utilizando la API de Meta y plantillas validadas.
                    </p>
                  </div>

                  {/* Motor 2: WhatsApp Multigrupo */}
                  <div
                    onClick={() => setEngine('whatsapp_multigroup')}
                    style={{
                      padding: '1rem',
                      borderRadius: '12px',
                      border: engine === 'whatsapp_multigroup' ? '2px solid #6366f1' : '1px solid var(--border, #333)',
                      backgroundColor: engine === 'whatsapp_multigroup' ? 'rgba(99, 102, 241, 0.12)' : 'var(--bg-primary, #111)',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Users size={20} color="#818cf8" />
                        <strong style={{ fontSize: '0.95rem', color: 'white' }}>WhatsApp Multigrupo (Directo)</strong>
                      </div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 'bold', padding: '2px 8px', borderRadius: '4px', backgroundColor: 'rgba(99, 102, 241, 0.2)', color: '#818cf8' }}>
                        Ideal para Comunidad
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', lineHeight: '1.4' }}>
                      Difunde avisos o eventos comunitarios en <strong>múltiples grupos de WhatsApp a la vez</strong> (Huertas, Bioferia, Elementales) con un solo clic.
                    </p>
                  </div>

                  {/* Motor 3: WhatsApp Goteo 1 a 1 */}
                  <div
                    onClick={() => setEngine('whatsapp_direct_drip')}
                    style={{
                      padding: '1rem',
                      borderRadius: '12px',
                      border: engine === 'whatsapp_direct_drip' ? '2px solid #f59e0b' : '1px solid var(--border, #333)',
                      backgroundColor: engine === 'whatsapp_direct_drip' ? 'rgba(245, 158, 11, 0.12)' : 'var(--bg-primary, #111)',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Smartphone size={20} color="#f59e0b" />
                        <strong style={{ fontSize: '0.95rem', color: 'white' }}>WhatsApp Goteo 1 a 1 (Drip Rate Anti-Spam)</strong>
                      </div>
                      <span style={{ fontSize: '0.7rem', fontWeight: 'bold', padding: '2px 8px', borderRadius: '4px', backgroundColor: 'rgba(245, 158, 11, 0.2)', color: '#f59e0b' }}>
                        Pausas Humanas
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', lineHeight: '1.4' }}>
                      Envía mensajes privados 1 a 1 a una lista de números desde el WhatsApp conectado, introduciendo <strong>pausas aleatorias de seguridad</strong> entre cada mensaje para evitar bloqueos.
                    </p>

                    {engine === 'whatsapp_direct_drip' && (
                      <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.75rem', backgroundColor: 'rgba(0,0,0,0.3)', padding: '0.5rem 0.75rem', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Intervalo entre mensajes:</span>
                        <input
                          type="number"
                          min="5"
                          max="60"
                          value={dripIntervalSeconds}
                          onChange={(e) => setDripIntervalSeconds(e.target.value)}
                          style={{
                            width: '60px',
                            padding: '3px 6px',
                            borderRadius: '4px',
                            border: '1px solid var(--border)',
                            backgroundColor: 'var(--bg-primary)',
                            color: 'white',
                            textAlign: 'center'
                          }}
                        />
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>segundos</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Selector de Modo de Audiencia */}
              <div style={{ display: 'flex', gap: '0.5rem', backgroundColor: 'var(--bg-primary, #111)', padding: '4px', borderRadius: '10px' }}>
                <button
                  type="button"
                  onClick={() => setAudienceMode('paste')}
                  style={{
                    flex: 1,
                    padding: '0.5rem',
                    borderRadius: '8px',
                    border: 'none',
                    fontSize: '0.8rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    backgroundColor: audienceMode === 'paste' ? 'var(--accent, #6366f1)' : 'transparent',
                    color: audienceMode === 'paste' ? 'white' : 'var(--text-secondary)'
                  }}
                >
                  📋 Pegar desde Excel / CSV
                </button>

                {engine === 'whatsapp_multigroup' && (
                  <button
                    type="button"
                    onClick={() => setAudienceMode('groups')}
                    style={{
                      flex: 1,
                      padding: '0.5rem',
                      borderRadius: '8px',
                      border: 'none',
                      fontSize: '0.8rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      backgroundColor: audienceMode === 'groups' ? 'var(--accent, #6366f1)' : 'transparent',
                      color: audienceMode === 'groups' ? 'white' : 'var(--text-secondary)'
                    }}
                  >
                    👥 Grupos de WhatsApp ({groups.length})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAudienceMode('crm')}
                  style={{
                    flex: 1,
                    padding: '0.5rem',
                    borderRadius: '8px',
                    border: 'none',
                    fontSize: '0.8rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    backgroundColor: audienceMode === 'crm' ? 'var(--accent, #6366f1)' : 'transparent',
                    color: audienceMode === 'crm' ? 'white' : 'var(--text-secondary)'
                  }}
                >
                  🗂️ Contactos del CRM ({crmContacts.length})
                </button>
              </div>

              {audienceMode === 'paste' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <label style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary, white)' }}>
                      Pegar lista de contactos (o subir archivo):
                    </label>
                    <label style={{
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      color: 'var(--accent, #818cf8)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}>
                      <Upload size={13} />
                      <span>Subir archivo .csv / .txt</span>
                      <input type="file" accept=".csv,.txt" onChange={handleFileUpload} style={{ display: 'none' }} />
                    </label>
                  </div>

                  <textarea
                    rows={6}
                    value={rawText}
                    onChange={(e) => parseRawInput(e.target.value)}
                    placeholder="Pega aquí columnas de Excel (Nombre, Teléfono, Tratamiento/Extra). Ejemplo:&#10;Juan Perez    1134567890    Ortodoncia&#10;Maria Gomez   1198765432    Blanqueamiento&#10;Lucas Romero  1155443322    Control Semestral"
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border, #333)',
                      backgroundColor: 'var(--bg-primary, #111)',
                      color: 'var(--text-primary, white)',
                      fontFamily: 'monospace',
                      fontSize: '0.82rem',
                      lineHeight: '1.4'
                    }}
                  />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary, #888)' }}>
                    ✨ Acepta filas copiadas con Ctrl+C directo de Excel o Google Sheets.
                  </span>
                </div>
              )}

              {audienceMode === 'groups' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <input
                      type="text"
                      placeholder="Buscar grupo..."
                      value={groupSearch}
                      onChange={(e) => setGroupSearch(e.target.value)}
                      style={{
                        padding: '0.4rem 0.75rem',
                        borderRadius: '6px',
                        border: '1px solid var(--border)',
                        backgroundColor: 'var(--bg-primary)',
                        color: 'white',
                        fontSize: '0.8rem',
                        width: '60%'
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleSelectAllGroups}
                      style={{
                        padding: '0.4rem 0.75rem',
                        borderRadius: '6px',
                        border: '1px solid var(--border)',
                        backgroundColor: 'var(--bg-primary)',
                        color: 'var(--text-primary)',
                        fontSize: '0.75rem',
                        cursor: 'pointer'
                      }}
                    >
                      {selectedGroupIds.size === groups.length ? 'Deseleccionar todos' : 'Seleccionar todos'}
                    </button>
                  </div>

                  <div style={{ maxHeight: '200px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {filteredGroups.map(grp => (
                      <div
                        key={grp.id}
                        onClick={() => handleToggleGroup(grp.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.6rem',
                          padding: '0.5rem 0.75rem',
                          borderRadius: '8px',
                          backgroundColor: selectedGroupIds.has(grp.id) ? 'rgba(99, 102, 241, 0.15)' : 'var(--bg-primary)',
                          border: selectedGroupIds.has(grp.id) ? '1px solid #6366f1' : '1px solid var(--border)',
                          cursor: 'pointer'
                        }}
                      >
                        {selectedGroupIds.has(grp.id) ? <CheckSquare size={16} color="#818cf8" /> : <Square size={16} color="gray" />}
                        <span style={{ fontSize: '0.85rem', color: 'white' }}>{grp.name || 'Grupo de WhatsApp'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {audienceMode === 'crm' && (
                <div style={{ maxHeight: '240px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {crmContacts.slice(0, 50).map(c => (
                    <div
                      key={c.id}
                      onClick={() => handleToggleCrmContact(c.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '8px',
                        backgroundColor: selectedCrmIds.has(c.id) ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-primary)',
                        border: selectedCrmIds.has(c.id) ? '1px solid #10b981' : '1px solid var(--border)',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        {selectedCrmIds.has(c.id) ? <CheckSquare size={16} color="#10b981" /> : <Square size={16} color="gray" />}
                        <div>
                          <div style={{ fontSize: '0.85rem', color: 'white', fontWeight: '500' }}>{c.name || c.pushname || 'Paciente'}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{c.number || c.id}</div>
                        </div>
                      </div>
                      {c.tag && (
                        <span style={{ fontSize: '0.7rem', padding: '2px 6px', borderRadius: '4px', backgroundColor: 'var(--bg-secondary)', color: 'var(--accent)' }}>
                          {c.tag}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Previsualización de Destinatarios Detectados */}
              <div style={{
                backgroundColor: 'var(--bg-primary, #111)',
                padding: '0.85rem',
                borderRadius: '10px',
                border: '1px solid var(--border, #333)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--text-primary, white)' }}>
                    Destinatarios Válidos ({parsedRecipients.length})
                  </span>
                  {parsedRecipients.length > 0 && (
                    <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 'bold' }}>✓ Lista lista para enviar</span>
                  )}
                </div>

                {parsedRecipients.length === 0 ? (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #888)', textAlign: 'center', padding: '1rem' }}>
                    Aún no se cargaron contactos. Pega filas de Excel o selecciona grupos arriba.
                  </div>
                ) : (
                  <div style={{ maxHeight: '140px', overflowY: 'auto' }}>
                    <table style={{ width: '100%', fontSize: '0.75rem', textAlign: 'left', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ color: 'var(--text-secondary, #888)', borderBottom: '1px solid var(--border, #333)' }}>
                          <th style={{ padding: '4px' }}>#</th>
                          <th style={{ padding: '4px' }}>Nombre</th>
                          <th style={{ padding: '4px' }}>Teléfono / ID</th>
                          <th style={{ padding: '4px' }}>Dato Extra</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedRecipients.slice(0, 15).map((r, idx) => (
                          <tr key={r.id || idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                            <td style={{ padding: '4px', color: 'var(--text-secondary)' }}>{idx + 1}</td>
                            <td style={{ padding: '4px', color: 'white', fontWeight: '500' }}>{r.name}</td>
                            <td style={{ padding: '4px', color: '#38bdf8', fontFamily: 'monospace' }}>{r.phone}</td>
                            <td style={{ padding: '4px', color: 'var(--text-secondary)' }}>{r.extra || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {parsedRecipients.length > 15 && (
                      <div style={{ textAlign: 'center', fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                        + {parsedRecipients.length - 15} destinatarios más...
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Plantillas Rápidas */}
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #aaa)', display: 'block', marginBottom: '0.35rem' }}>
                  ⚡ Cargar Plantilla Sugerida:
                </label>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => applyPreset('control_dental')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--bg-primary)',
                      color: '#10b981',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    🦷 Control Anual COB
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('presupuesto')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--bg-primary)',
                      color: '#3b82f6',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    📋 Seguimiento Presupuesto
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('comunidad_evento')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--bg-primary)',
                      color: '#818cf8',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    🌿 Convocatoria Comunitaria
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('comunidad_directo')}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--bg-primary)',
                      color: '#f59e0b',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    📢 Aviso a Vecinos
                  </button>
                </div>
              </div>

              {/* Editor de Mensaje */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary, white)' }}>
                    Redactar Mensaje:
                  </label>
                  <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Insertar variable:</span>
                    <button
                      type="button"
                      onClick={() => handleInsertVariable('nombre')}
                      style={{ padding: '2px 6px', fontSize: '0.72rem', borderRadius: '4px', border: '1px solid #6366f1', background: 'rgba(99, 102, 241, 0.1)', color: '#818cf8', cursor: 'pointer' }}
                    >
                      {'{nombre}'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertVariable('dato')}
                      style={{ padding: '2px 6px', fontSize: '0.72rem', borderRadius: '4px', border: '1px solid #10b981', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', cursor: 'pointer' }}
                    >
                      {'{dato}'}
                    </button>
                  </div>
                </div>

                <textarea
                  rows={5}
                  value={messageTemplate}
                  onChange={(e) => setMessageTemplate(e.target.value)}
                  placeholder="Hola {nombre}, te escribimos para..."
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border, #333)',
                    backgroundColor: 'var(--bg-primary, #111)',
                    color: 'var(--text-primary, white)',
                    fontSize: '0.88rem',
                    lineHeight: '1.4'
                  }}
                />
              </div>

              {/* Previsualización en Vivo de WhatsApp */}
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary, #aaa)', display: 'block', marginBottom: '0.35rem' }}>
                  📱 Previsualización en WhatsApp:
                </label>
                <div style={{
                  backgroundColor: '#0b141a',
                  border: '1px solid #222d34',
                  borderRadius: '12px',
                  padding: '1rem',
                  backgroundImage: 'radial-gradient(circle at center, rgba(255,255,255,0.03) 1px, transparent 1px)',
                  backgroundSize: '20px 20px'
                }}>
                  <div style={{
                    backgroundColor: '#005c4b',
                    color: '#e9edef',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    maxWidth: '85%',
                    fontSize: '0.85rem',
                    lineHeight: '1.4',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.3)',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word'
                  }}>
                    {messageTemplate
                      ? messageTemplate
                          .replace(/{nombre}/gi, parsedRecipients[0]?.name || 'Juan')
                          .replace(/{dato}/gi, parsedRecipients[0]?.extra || 'Ortodoncia')
                      : 'Escribe un mensaje para ver cómo se verá en el teléfono del destinatario...'}
                    <div style={{ textAlign: 'right', fontSize: '0.65rem', color: 'rgba(255,255,255,0.6)', marginTop: '4px' }}>
                      12:30 ✓✓
                    </div>
                  </div>
                </div>
              </div>

              {/* Resumen Final de Campaña */}
              <div style={{
                backgroundColor: 'rgba(99, 102, 241, 0.08)',
                border: '1px solid rgba(99, 102, 241, 0.25)',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                fontSize: '0.8rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div>
                  <strong style={{ color: 'white' }}>Campaña: {name || 'Sin nombre'}</strong>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    {parsedRecipients.length} destinatarios • Motor: {engine === 'zernio' ? 'Meta Cloud (Oficial)' : engine === 'whatsapp_multigroup' ? 'WhatsApp Multigrupo' : `WhatsApp Goteo (${dripIntervalSeconds}s)`}
                  </div>
                </div>
                <div style={{ textAlign: 'right', color: currentAccount.color, fontWeight: 'bold' }}>
                  {currentAccount.icon} {currentAccount.name}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Wizard Footer Controls */}
        <div style={{
          padding: '1rem 1.5rem',
          borderTop: '1px solid var(--border, #333)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'var(--bg-primary, #111)'
        }}>
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              style={{
                padding: '0.55rem 1rem',
                backgroundColor: 'transparent',
                border: '1px solid var(--border, #333)',
                borderRadius: '8px',
                color: 'var(--text-primary, white)',
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <ChevronLeft size={16} />
              Atrás
            </button>
          ) : <div />}

          <div style={{ display: 'flex', gap: '0.65rem' }}>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && !name.trim()) {
                    alert('Por favor ingresa un nombre para la campaña.');
                    return;
                  }
                  if (step === 2 && parsedRecipients.length === 0) {
                    alert('Debes ingresar al menos un destinatario.');
                    return;
                  }
                  setStep(step + 1);
                }}
                style={{
                  padding: '0.55rem 1.25rem',
                  backgroundColor: 'var(--accent, #6366f1)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: 'bold',
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem'
                }}
              >
                Siguiente
                <ChevronRight size={16} />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveCampaign('draft')}
                  disabled={loading}
                  style={{
                    padding: '0.55rem 1rem',
                    backgroundColor: 'transparent',
                    border: '1px solid var(--border, #333)',
                    borderRadius: '8px',
                    color: 'var(--text-primary, white)',
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  Guardar Borrador
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveCampaign('sending')}
                  disabled={loading}
                  style={{
                    padding: '0.55rem 1.25rem',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)'
                  }}
                >
                  <Sparkles size={16} />
                  {loading ? 'Iniciando...' : 'Iniciar Envío Ahora'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
