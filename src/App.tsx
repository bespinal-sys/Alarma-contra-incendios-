import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  LogOut,
  Moon,
  Sun,
  XCircle,
} from 'lucide-react';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { DevicesView } from './components/DevicesView';
import { IncidentDetailModal } from './components/IncidentDetailModal';
import { IncidentFormModal } from './components/IncidentFormModal';
import { IncidentsView } from './components/IncidentsView';
import { LoginScreen } from './components/LoginScreen';
import {
  type ActiveTab,
  MobileBottomNav,
  TopHeader,
} from './components/NavigationChrome';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReportsView } from './components/ReportsView';
import { SectorsView } from './components/SectorsView';
import { StatsStrip } from './components/StatsStrip';
import { auth, googleProvider, isAdminEmail } from './lib/firebase';
import {
  createIncidentWithPhotos,
  createPortableDevice,
  deleteIncidentWithPhotos,
  deletePortableDevice,
  seedDemoData,
  subscribeDevices,
  subscribeIncidents,
  updateIncidentStatus,
  updatePortableDevice,
} from './services/firestoreService';
import {
  type DeviceDraft,
  type EdificioSector,
  type EstadoEquipo,
  type EstadoIncidente,
  type IncidentDraft,
  type IncidentRecord,
  type PendingImage,
  type PortableDeviceRecord,
} from './types/incidents';

type ToastType = 'success' | 'warning' | 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  type: ToastType;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('incidentes');
  const [viewAllAdmin, setViewAllAdmin] = useState(false);

  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [incidentsLoading, setIncidentsLoading] = useState(true);
  const [devices, setDevices] = useState<PortableDeviceRecord[]>([]);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [prefillSector, setPrefillSector] = useState<EdificioSector | ''>('');
  const [prefillNivel, setPrefillNivel] = useState('');

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [incidentToDelete, setIncidentToDelete] = useState<IncidentRecord | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const isAdmin = isAdminEmail(user?.email);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3600);
  }, []);

  // Theme sync
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setIncidents([]);
        setDevices([]);
        setIncidentsLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Firestore real-time subscriptions gated on authReady && uid
  const uid = user?.uid ?? null;
  const adminScope = isAdmin && viewAllAdmin;

  useEffect(() => {
    if (!authReady || !uid) return;
    setIncidentsLoading(true);
    const unsubIncidents = subscribeIncidents(
      uid,
      adminScope,
      (rows) => {
        setIncidents(rows);
        setIncidentsLoading(false);
      },
      () => {
        setIncidentsLoading(false);
      },
    );
    const unsubDevices = subscribeDevices(uid, adminScope, (rows) => {
      setDevices(rows);
    });
    return () => {
      unsubIncidents();
      unsubDevices();
    };
  }, [authReady, uid, adminScope]);

  async function handleSignIn() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('auth/unauthorized-domain')) {
        setAuthError(
          `El dominio actual (${window.location.hostname}) no está autorizado en Firebase Authentication. Agrégalo en Firebase Console → Authentication → Settings → Authorized domains o abre la app desde la URL publicada.`,
        );
      } else {
        setAuthError(
          msg || 'No se pudo completar el inicio de sesión con Google.',
        );
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  function openRegisterModal(sector: EdificioSector | '' = '', nivel = '') {
    setPrefillSector(sector);
    setPrefillNivel(nivel);
    setFormModalOpen(true);
  }

  async function handleCreateIncident(draft: IncidentDraft, images: PendingImage[]) {
    if (!uid) return;
    const ownerName = user?.displayName || user?.email?.split('@')[0] || 'Operador';
    const code = await createIncidentWithPhotos(uid, ownerName, draft, images);
    setFormModalOpen(false);
    showToast(`Incidente ${code} guardado correctamente.`);
  }

  async function handleConfirmDeleteIncident() {
    if (!incidentToDelete) return;
    const code = incidentToDelete.incidentCode;
    await deleteIncidentWithPhotos(incidentToDelete.id);
    if (selectedIncidentId === incidentToDelete.id) {
      setSelectedIncidentId(null);
    }
    setIncidentToDelete(null);
    showToast(`Registro ${code} eliminado.`, 'info');
  }

  async function handleUpdateIncidentStatus(incidentId: string, estado: EstadoIncidente) {
    await updateIncidentStatus(incidentId, estado);
    showToast('Estado del incidente actualizado.');
  }

  async function handleCreateDevice(draft: DeviceDraft) {
    if (!uid) return;
    await createPortableDevice(uid, draft);
    showToast('Dispositivo portátil registrado.');
  }

  async function handleUpdateDeviceState(deviceId: string, estadoEquipo: EstadoEquipo) {
    await updatePortableDevice(deviceId, { estadoEquipo });
    showToast('Estado del equipo actualizado.');
  }

  async function handleDeleteDevice(deviceId: string) {
    await deletePortableDevice(deviceId);
    showToast('Dispositivo eliminado del inventario.', 'info');
  }

  async function handleSeedDemo() {
    if (!uid) return;
    const alreadySeeded = incidents.some((i) => i.incidentCode === 'ALM-849102');
    if (alreadySeeded) {
      showToast('Los datos de demostración ya fueron cargados.', 'info');
      return;
    }
    const ownerName = user?.displayName || user?.email?.split('@')[0] || 'Brigada';
    await seedDemoData(uid, ownerName);
    showToast('Datos de demostración agregados correctamente.');
  }

  function handleExportCsv() {
    if (incidents.length === 0) {
      showToast('No existen registros para exportar.', 'warning');
      return;
    }

    const headers = [
      'ID',
      'Fecha_Hora',
      'Edificio',
      'Nivel',
      'Tipo_Alarma',
      'Dispositivo_Portatil',
      'Lectura_Sensor',
      'Causa_Detectada',
      'Detalle_Causa',
      'Comunicado_Correcto',
      'Incumplimiento_Procedimiento',
      'Estado',
      'Observaciones',
    ].join(',');

    const escapeCsv = (val: string | undefined) =>
      `"${(val || '').replace(/"/g, '""')}"`;

    const rows = incidents.map((a) =>
      [
        a.incidentCode,
        a.fechaHora,
        escapeCsv(a.edificio),
        escapeCsv(a.nivel),
        escapeCsv(a.tipo),
        escapeCsv(a.dispositivoId),
        escapeCsv(a.lecturaSensor),
        a.causaDetectada ? 'SI' : 'NO',
        escapeCsv(a.causaDetalle),
        a.comunicadoCorrecto ? 'SI' : 'NO',
        a.incumplimientoProcedimiento ? 'SI' : 'NO',
        a.estado,
        escapeCsv(a.observaciones),
      ].join(','),
    );

    const csv = `\uFEFF${headers}\n${rows.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Alarmas_CentroCivico_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Exportación CSV generada.');
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Verificando sesión...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSignIn={handleSignIn}
        loading={authLoading}
        errorMessage={authError}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
      />
    );
  }

  const selectedIncident =
    incidents.find((item) => item.id === selectedIncidentId) || null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24 md:pb-10 transition-colors">
      <TopHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenRegister={() => openRegisterModal()}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onSignOut={() => void handleSignOut()}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        {/* Barra secundaria de contexto y preferencias (fuera de TopBar) */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {user.displayName || user.email}
            </span>
            <span aria-hidden="true">·</span>
            <span>Centro de Control Portátil contra Incendios</span>
            {isAdmin && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setViewAllAdmin((v) => !v)}
                  className="font-medium text-sky-600 dark:text-sky-400 hover:underline"
                >
                  {viewAllAdmin ? 'Viendo todos los operadores' : 'Ver todos los operadores'}
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            <PWAInstallButton />
            <div className="hidden md:flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {darkMode ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Tema Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    <span>Tema Oscuro</span>
                  </>
                )}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Salir</span>
              </button>
            </div>
          </div>
        </div>

        <StatsStrip incidents={incidents} />

        {activeTab === 'incidentes' && (
          <IncidentsView
            incidents={incidents}
            loading={incidentsLoading}
            onViewDetail={(inc) => setSelectedIncidentId(inc.id)}
            onRequestDelete={(inc) => setIncidentToDelete(inc)}
            onExportCsv={handleExportCsv}
            onSeedDemo={handleSeedDemo}
            onOpenRegister={() => openRegisterModal()}
          />
        )}

        {activeTab === 'sectores' && (
          <SectorsView
            incidents={incidents}
            onQuickRegister={(sector, nivel) => openRegisterModal(sector, nivel)}
          />
        )}

        {activeTab === 'equipos' && (
          <DevicesView
            devices={devices}
            onCreateDevice={handleCreateDevice}
            onUpdateDeviceState={handleUpdateDeviceState}
            onDeleteDevice={handleDeleteDevice}
          />
        )}

        {activeTab === 'reportes' && (
          <ReportsView
            incidents={incidents}
            onExportCsv={handleExportCsv}
            onNotify={showToast}
          />
        )}
      </main>

      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenRegister={() => openRegisterModal()}
      />

      <IncidentFormModal
        open={formModalOpen}
        devices={devices}
        initialEdificio={prefillSector}
        initialNivel={prefillNivel}
        onClose={() => setFormModalOpen(false)}
        onSubmit={handleCreateIncident}
        onNotify={showToast}
      />

      <IncidentDetailModal
        incident={selectedIncident}
        isAdmin={isAdmin}
        onClose={() => setSelectedIncidentId(null)}
        onUpdateStatus={handleUpdateIncidentStatus}
        onNotify={showToast}
      />

      <DeleteConfirmModal
        open={Boolean(incidentToDelete)}
        itemLabel={incidentToDelete?.incidentCode || ''}
        onCancel={() => setIncidentToDelete(null)}
        onConfirm={handleConfirmDeleteIncident}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 dark:bg-slate-800 text-white px-4 py-3 rounded-xl border border-slate-700 shadow-lg flex items-center gap-2.5 max-w-sm no-print"
        >
          {toast.type === 'warning' && (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          {toast.type === 'error' && (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          {toast.type === 'info' && (
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          {toast.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
