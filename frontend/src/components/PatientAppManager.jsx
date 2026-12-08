import { useState, useEffect } from 'react';
import {
  Smartphone, Users, Calendar, Activity, Gift, Star, Plus, CheckCircle, Award
} from 'lucide-react';
import { db } from '../firebase';
import {
  collection, onSnapshot, doc, setDoc, addDoc, updateDoc
} from 'firebase/firestore';

const COB_DOCTORS = [
  'Od. Enzo José Vesco',
  'Od. Nicolás Marquina',
  'Od. Sergio Julio Balquin',
  'Od. Liliana Von Kluges',
  'Od. Victor Hugo Svampa',
  'Od. Analía Mosquera',
  'Od. Rodolfo Couto',
  'Od. Daniela Grinspun'
];

export default function PatientAppManager() {
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [treatments, setTreatments] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [section, setSection] = useState('patients'); // 'patients' | 'appointments' | 'treatments' | 'redemptions'
  const [selectedPatientId, setSelectedPatientId] = useState('');

  // Quick Add Turno Form
  const [apptDate, setApptDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [apptTime, setApptTime] = useState('15:00');
  const [apptSpecialty, setApptSpecialty] = useState('Odontología General y Limpieza');
  const [apptDoctor, setApptDoctor] = useState(COB_DOCTORS[0]);
  const [apptPrep, setApptPrep] = useState('Asistir 10 minutos antes.');

  // Quick Add Treatment Form
  const [tratTitle, setTratTitle] = useState('Alineadores Invisibles Digitales 3D');
  const [tratDoctor, setTratDoctor] = useState(COB_DOCTORS[3]);
  const [tratProgress, setTratProgress] = useState(35);
  const [tratNote, setTratNote] = useState('Evolución favorable según lo planificado.');

  useEffect(() => {
    const unsubP = onSnapshot(collection(db, 'app_patients'), (snap) => {
      const arr = [];
      snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
      arr.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
      setPatients(arr);
      if (arr.length > 0 && !selectedPatientId) {
        setSelectedPatientId(arr[0].id);
      }
    });

    const unsubA = onSnapshot(collection(db, 'app_appointments'), (snap) => {
      const arr = [];
      snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
      arr.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
      setAppointments(arr);
    });

    const unsubT = onSnapshot(collection(db, 'app_treatments'), (snap) => {
      const arr = [];
      snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
      arr.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
      setTreatments(arr);
    });

    const unsubR = onSnapshot(collection(db, 'app_redemptions'), (snap) => {
      const arr = [];
      snap.forEach((d) => arr.push({ id: d.id, ...d.data() }));
      arr.sort((a, b) => (Number(b.redeemedAt) || 0) - (Number(a.redeemedAt) || 0));
      setRedemptions(arr);
    });

    return () => {
      unsubP();
      unsubA();
      unsubT();
      unsubR();
    };
  }, []);

  const handleAdjustPoints = async (pat, delta) => {
    const nextPts = Math.max(0, Number(pat.smilePoints || 0) + delta);
    await setDoc(doc(db, 'app_patients', pat.id), { smilePoints: nextPts }, { merge: true });
  };

  const handleAssignAppointment = async (e) => {
    e.preventDefault();
    if (!selectedPatientId) return alert('Seleccioná primero un paciente registrado en la App.');
    const pat = patients.find((p) => p.id === selectedPatientId);
    await addDoc(collection(db, 'app_appointments'), {
      patientId: selectedPatientId,
      patientName: pat?.name || '',
      patientDni: pat?.dni || '',
      patientPhone: pat?.phone || '',
      date: apptDate,
      time: apptTime,
      specialty: apptSpecialty,
      doctorName: apptDoctor,
      prepInstructions: apptPrep,
      status: 'pendiente_confirmacion',
      createdAt: Date.now()
    });
    alert('¡Turno cargado! Ya aparece en vivo en el celular del paciente para que confirme asistencia.');
  };

  const handleUpdateApptStatus = async (apptId, status) => {
    await updateDoc(doc(db, 'app_appointments', apptId), { status });
  };

  const handleAssignTreatment = async (e) => {
    e.preventDefault();
    if (!selectedPatientId) return alert('Seleccioná primero un paciente.');
    await addDoc(collection(db, 'app_treatments'), {
      patientId: selectedPatientId,
      title: tratTitle,
      doctorName: tratDoctor,
      startDate: new Date().toLocaleDateString('es-AR'),
      estimatedEnd: 'En seguimiento',
      progress: Number(tratProgress),
      status: 'En curso',
      nextMilestone: 'Próximo control programado en COB',
      clinicalNote: tratNote,
      steps: [
        { label: 'Diagnóstico Inicial en COB', done: true, date: 'Completado' },
        { label: 'Etapa Activa de Tratamiento', current: true, done: false, date: 'En curso' },
        { label: 'Alta Clínica & Mantenimiento Preventivo', done: false, date: 'Próximo' }
      ],
      createdAt: Date.now()
    });
    alert('¡Tratamiento asignado en tiempo real a la App del paciente!');
  };

  const handleUpdateTreatmentProgress = async (tratId, nextProgress) => {
    await updateDoc(doc(db, 'app_treatments', tratId), {
      progress: Math.min(100, Math.max(0, Number(nextProgress)))
    });
  };

  const handleDeliverVoucher = async (redId) => {
    await updateDoc(doc(db, 'app_redemptions', redId), {
      status: 'entregado',
      deliveredAt: Date.now()
    });
  };

  return (
    <div style={{ padding: '2.25rem', flex: 1, overflowY: 'auto' }}>
      <div style={{ marginBottom: '1.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
            <Smartphone color="#06b6d4" size={30} /> App Pacientes · Mi COB
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Administrá turnos, progreso de tratamientos, Puntos Sonrisa y canjes de Limpiezas de Regalo sincronizados con la App del paciente.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.15rem' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '0.3rem' }}>Pacientes en la App</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#06b6d4' }}>{patients.length}</div>
        </div>
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.15rem' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '0.3rem' }}>Turnos App Activos</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#10b981' }}>
            {appointments.filter((a) => a.status !== 'completado').length}
          </div>
        </div>
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.15rem' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '0.3rem' }}>Tratamientos en Seguimiento</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#818cf8' }}>{treatments.length}</div>
        </div>
        <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.15rem' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '0.3rem' }}>Cupones / Limpiezas Canjeadas</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, color: '#f59e0b' }}>{redemptions.length}</div>
        </div>
      </div>

      {/* Section Switcher */}
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        {[
          { id: 'patients', label: 'Pacientes & Puntos Sonrisa', icon: Users },
          { id: 'appointments', label: 'Turnos de la App', icon: Calendar },
          { id: 'treatments', label: 'Tratamientos & Evolución', icon: Activity },
          { id: 'redemptions', label: 'Canjes Club COB', icon: Gift }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSection(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.6rem 1.05rem',
                borderRadius: '10px',
                border: active ? '1px solid #06b6d4' : '1px solid var(--border)',
                background: active ? 'rgba(6, 182, 212, 0.16)' : 'var(--bg-secondary)',
                color: active ? '#22d3ee' : 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              <Icon size={16} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* SECTION 1: PATIENTS */}
      {section === 'patients' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {patients.length === 0 ? (
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '14px', padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              Aún no hay pacientes reales registrados en la App Mi COB. Cuando un paciente cree su cuenta con DNI y WhatsApp aparecerá aquí automáticamente.
            </div>
          ) : (
            patients.map((p) => (
              <div
                key={p.id}
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: '14px',
                  padding: '1.15rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{p.name}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    DNI: {p.dni} · WhatsApp: {p.phone} {p.googleReviewClaimed ? '· ⭐ Dejó Reseña Google' : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <span style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', padding: '0.35rem 0.75rem', borderRadius: '999px', fontWeight: 700, fontSize: '0.83rem' }}>
                    ⭐ {p.smilePoints || 0} pts
                  </span>
                  <button
                    onClick={() => handleAdjustPoints(p, 200)}
                    style={{ padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1px solid #10b981', background: 'rgba(16, 185, 129, 0.14)', color: '#34d399', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
                  >
                    +200 pts (Control asistido)
                  </button>
                  <button
                    onClick={() => handleAdjustPoints(p, 350)}
                    style={{ padding: '0.45rem 0.75rem', borderRadius: '8px', border: '1px solid #06b6d4', background: 'rgba(6, 182, 212, 0.14)', color: '#22d3ee', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }}
                  >
                    +350 pts (Referido)
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION 2: APPOINTMENTS */}
      {section === 'appointments' && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          {patients.length > 0 && (
            <form
              onSubmit={handleAssignAppointment}
              style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.25rem', display: 'grid', gap: '0.85rem' }}
            >
              <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Plus size={18} color="#06b6d4" /> Asignar Nuevo Turno a un Paciente de la App
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} (DNI {p.dni})</option>
                  ))}
                </select>
                <input
                  type="date"
                  value={apptDate}
                  onChange={(e) => setApptDate(e.target.value)}
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                />
                <input
                  type="time"
                  value={apptTime}
                  onChange={(e) => setApptTime(e.target.value)}
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                />
                <select
                  value={apptDoctor}
                  onChange={(e) => setApptDoctor(e.target.value)}
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                >
                  {COB_DOCTORS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '0.75rem' }}>
                <input
                  type="text"
                  placeholder="Especialidad / Motivo"
                  value={apptSpecialty}
                  onChange={(e) => setApptSpecialty(e.target.value)}
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                />
                <input
                  type="text"
                  placeholder="Indicación previa para el paciente"
                  value={apptPrep}
                  onChange={(e) => setApptPrep(e.target.value)}
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                />
                <button
                  type="submit"
                  style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#06b6d4', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cargar Turno
                </button>
              </div>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {appointments.map((a) => (
              <div
                key={a.id}
                style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>
                    {a.date} · {a.time} hs — {a.patientName || a.patientId}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {a.specialty} con {a.doctorName} · Estado: <strong>{a.status}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {a.status === 'solicitado_app' && (
                    <button
                      onClick={() => handleUpdateApptStatus(a.id, 'confirmado')}
                      style={{ padding: '0.45rem 0.8rem', borderRadius: '8px', border: 'none', background: '#10b981', color: '#fff', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Confirmar Turno
                    </button>
                  )}
                  {a.status !== 'completado' && (
                    <button
                      onClick={() => handleUpdateApptStatus(a.id, 'completado')}
                      style={{ padding: '0.45rem 0.8rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Marcar Realizado
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 3: TREATMENTS */}
      {section === 'treatments' && (
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          {patients.length > 0 && (
            <form
              onSubmit={handleAssignTreatment}
              style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.25rem', display: 'grid', gap: '0.85rem' }}
            >
              <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Iniciar Seguimiento de Tratamiento en la App</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.75rem' }}>
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                >
                  {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input
                  type="text"
                  value={tratTitle}
                  onChange={(e) => setTratTitle(e.target.value)}
                  placeholder="Nombre del tratamiento"
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                />
                <select
                  value={tratDoctor}
                  onChange={(e) => setTratDoctor(e.target.value)}
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                >
                  {COB_DOCTORS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={tratProgress}
                  onChange={(e) => setTratProgress(e.target.value)}
                  placeholder="% Avance"
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.75rem' }}>
                <input
                  type="text"
                  value={tratNote}
                  onChange={(e) => setTratNote(e.target.value)}
                  placeholder="Nota clínica visible para el paciente"
                  style={{ padding: '0.6rem', borderRadius: '8px', background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border)' }}
                />
                <button
                  type="submit"
                  style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#06b6d4', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                >
                  Publicar en App
                </button>
              </div>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {treatments.map((t) => (
              <div
                key={t.id}
                style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{t.title} ({t.progress}%)</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Paciente ID: {t.patientId} · {t.doctorName}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  {[25, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      onClick={() => handleUpdateTreatmentProgress(t.id, pct)}
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: '7px',
                        border: '1px solid var(--border)',
                        background: t.progress === pct ? '#06b6d4' : 'var(--bg-primary)',
                        color: t.progress === pct ? '#fff' : 'var(--text-secondary)',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: REDEMPTIONS */}
      {section === 'redemptions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {redemptions.length === 0 ? (
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '14px', padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              Los cupones de Precios Especiales y Limpiezas de Regalo que activen los pacientes desde su celular aparecerán aquí.
            </div>
          ) : (
            redemptions.map((r) => (
              <div
                key={r.id}
                style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '12px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{r.benefitTitle} ({r.promoCode})</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Paciente: {r.patientName} (DNI {r.patientDni} · {r.patientPhone})
                  </div>
                </div>
                {r.status === 'entregado' ? (
                  <span style={{ color: '#10b981', fontWeight: 700, fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle size={15} /> Aplicado en consultorio
                  </span>
                ) : (
                  <button
                    onClick={() => handleDeliverVoucher(r.id)}
                    style={{ padding: '0.45rem 0.9rem', borderRadius: '8px', border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    Validar y Marcar Aplicado
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
