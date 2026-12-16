import React, { useMemo, useState } from 'react';
import {
  Building2,
  FileSpreadsheet,
  FileText,
  Globe,
  ImagePlus,
  Printer,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import {
  exportBatchIncidentsExcel,
  exportSingleIncidentExcel,
} from '../lib/excelExport';
import { compressImageToDataUrl } from '../lib/imageUtils';
import { fetchIncidentPhotos } from '../services/localStoreService';
import {
  EDIFICIOS_META,
  type EdificioSector,
  type IncidentPhotoRecord,
  type IncidentRecord,
  TIPOS_ALARMA,
} from '../types/incidents';
import {
  DEFAULT_REPORT_CONFIG,
  loadReportConfig,
  type ReportHeaderConfig,
  saveReportConfig,
} from '../types/reportConfig';
import { FormalAlarmReport } from './FormalAlarmReport';

type ReportScope = 'particular' | 'edificio' | 'general';

interface ReportsViewProps {
  incidents: IncidentRecord[];
  onExportCsv: () => void;
  onNotify?: (message: string, type?: 'success' | 'warning' | 'error' | 'info') => void;
}

async function fetchPhotosForIncidents(
  list: IncidentRecord[],
): Promise<Record<string, IncidentPhotoRecord[]>> {
  const result: Record<string, IncidentPhotoRecord[]> = {};
  const withImages = list.filter((i) => i.imageCount > 0);
  const chunkSize = 4;
  for (let i = 0; i < withImages.length; i += chunkSize) {
    const slice = withImages.slice(i, i + chunkSize);
    const fetched = await Promise.all(
      slice.map(async (inc) => {
        const photos = await fetchIncidentPhotos(inc.id);
        return { id: inc.id, photos };
      }),
    );
    fetched.forEach(({ id, photos }) => {
      result[id] = photos;
    });
  }
  return result;
}

function formatShortDate(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  incidents,
  onExportCsv,
  onNotify,
}) => {
  const [scope, setScope] = useState<ReportScope>('particular');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(
    () => incidents[0]?.id || '',
  );
  const [selectedEdificio, setSelectedEdificio] = useState<EdificioSector>(
    EDIFICIOS_META[0].id,
  );

  const [config, setConfig] = useState<ReportHeaderConfig>(() => loadReportConfig());
  const [showConfig, setShowConfig] = useState(false);

  const [busyAction, setBusyAction] = useState<'pdf' | 'excel' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPhotos, setPreviewPhotos] = useState<Record<string, IncidentPhotoRecord[]>>(
    {},
  );
  const [previewIncidents, setPreviewIncidents] = useState<IncidentRecord[]>([]);

  const effectiveSelectedId = useMemo(() => {
    if (incidents.some((i) => i.id === selectedIncidentId)) {
      return selectedIncidentId;
    }
    return incidents[0]?.id || '';
  }, [incidents, selectedIncidentId]);

  const targetIncidents = useMemo(() => {
    if (scope === 'particular') {
      const found = incidents.find((i) => i.id === effectiveSelectedId);
      return found ? [found] : [];
    }
    if (scope === 'edificio') {
      return incidents.filter((i) => i.edificio === selectedEdificio);
    }
    return incidents;
  }, [scope, incidents, effectiveSelectedId, selectedEdificio]);

  const scopeTitle = useMemo(() => {
    if (scope === 'particular' && targetIncidents[0]) {
      return `Activación ${targetIncidents[0].incidentCode}`;
    }
    if (scope === 'edificio') {
      return `Reporte de Alarmas · ${selectedEdificio}`;
    }
    return 'Reporte General de Activaciones de Alarma';
  }, [scope, targetIncidents, selectedEdificio]);

  function updateConfigField<K extends keyof ReportHeaderConfig>(
    key: K,
    value: ReportHeaderConfig[K],
  ) {
    setConfig((prev) => {
      const next = { ...prev, [key]: value };
      saveReportConfig(next);
      return next;
    });
  }

  async function handleLogoUpload(
    slot: 'logoIzquierdo' | 'logoCentro' | 'logoDerecho',
    files: FileList | null,
  ) {
    if (!files || !files[0]) return;
    try {
      const dataUrl = await compressImageToDataUrl(files[0]);
      updateConfigField(slot, dataUrl);
      onNotify?.('Logotipo cargado para el encabezado del reporte.');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'No se pudo procesar el logotipo.',
        'error',
      );
    }
  }

  function handleSaveConfigNotice() {
    saveReportConfig(config);
    onNotify?.('Datos de supervisión y logos guardados.');
  }

  function handleResetConfig() {
    setConfig({ ...DEFAULT_REPORT_CONFIG });
    saveReportConfig({ ...DEFAULT_REPORT_CONFIG });
    onNotify?.('Configuración de encabezado restablecida.', 'info');
  }

  async function handleOpenPdfPreview() {
    if (targetIncidents.length === 0) {
      onNotify?.('No hay activaciones en el alcance seleccionado.', 'warning');
      return;
    }
    setBusyAction('pdf');
    try {
      const photosMap = await fetchPhotosForIncidents(targetIncidents);
      setPreviewIncidents(targetIncidents);
      setPreviewPhotos(photosMap);
      setPreviewOpen(true);
    } catch {
      onNotify?.('No se pudieron cargar las evidencias para el reporte.', 'error');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleExportExcel() {
    if (targetIncidents.length === 0) {
      onNotify?.('No hay activaciones en el alcance seleccionado.', 'warning');
      return;
    }
    setBusyAction('excel');
    try {
      const photosMap = await fetchPhotosForIncidents(targetIncidents);
      if (scope === 'particular' && targetIncidents.length === 1) {
        const inc = targetIncidents[0];
        await exportSingleIncidentExcel(inc, photosMap[inc.id] || [], config);
        onNotify?.(`Excel ${inc.incidentCode} descargado correctamente.`);
      } else {
        const dateTag = new Date().toISOString().slice(0, 10);
        const slug =
          scope === 'edificio'
            ? selectedEdificio.replace(/\s+/g, '_')
            : 'General_Todas_Alarmas';
        await exportBatchIncidentsExcel(
          targetIncidents,
          photosMap,
          config,
          scopeTitle,
          `Reporte_Alarmas_${slug}_${dateTag}.xlsx`,
        );
        onNotify?.(
          `Excel generado con ${targetIncidents.length} ${
            targetIncidents.length === 1 ? 'activación' : 'activaciones'
          }.`,
        );
      }
    } catch {
      onNotify?.('No se pudo generar el archivo Excel.', 'error');
    } finally {
      setBusyAction(null);
    }
  }

  const total = incidents.length;
  const conformes = incidents.filter((i) => !i.incumplimientoProcedimiento).length;
  const tasaConformidad = total > 0 ? Math.round((conformes / total) * 100) : 100;

  return (
    <div className="space-y-4">
      {/* Centro de Generación de Reportes Formales */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Generador de Reportes de Activación de Alarma
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Exporta en formato oficial (PDF / Impresión y Excel .xlsx) por evento, edificio o reporte general.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowConfig((s) => !s)}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Settings2 className="w-4 h-4 text-rose-600" />
            <span>{showConfig ? 'Ocultar Supervisión y Logos' : 'Supervisión y Logos'}</span>
          </button>
        </div>

        {/* Panel de Configuración de Supervisión y Logos */}
        {showConfig && (
          <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                Encabezado Institucional y Datos de Supervisión
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetConfig}
                  className="text-xs text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 font-medium"
                >
                  Restablecer
                </button>
                <button
                  type="button"
                  onClick={handleSaveConfigNotice}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
                >
                  Guardar datos
                </button>
              </div>
            </div>

            {/* Datos Supervisión Grupo Promotor Aries */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Supervisión de Operación — Grupo Promotor Aries
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={config.supervisionNombre}
                  onChange={(e) => updateConfigField('supervisionNombre', e.target.value)}
                  placeholder="Nombre del supervisor"
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="email"
                  value={config.supervisionCorreo}
                  onChange={(e) => updateConfigField('supervisionCorreo', e.target.value)}
                  placeholder="Correo electrónico"
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="tel"
                  value={config.supervisionCelular}
                  onChange={(e) => updateConfigField('supervisionCelular', e.target.value)}
                  placeholder="No. celular"
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
            </div>

            {/* Datos Inversionista DOIH */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Inversionista Operador Privado — DOIH
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={config.doihNombre}
                  onChange={(e) => updateConfigField('doihNombre', e.target.value)}
                  placeholder="Supervisor infraestructura"
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="email"
                  value={config.doihCorreo}
                  onChange={(e) => updateConfigField('doihCorreo', e.target.value)}
                  placeholder="Correo electrónico"
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="tel"
                  value={config.doihCelular}
                  onChange={(e) => updateConfigField('doihCelular', e.target.value)}
                  placeholder="No. celular"
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
            </div>

            {/* 3 Logos Institucionales */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Logotipos del Encabezado (opcional, hasta 3 espacios)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    { key: 'logoIzquierdo', label: 'Logo izquierdo' },
                    { key: 'logoCentro', label: 'Logo central' },
                    { key: 'logoDerecho', label: 'Logo derecho' },
                  ] as const
                ).map((item) => {
                  const currentLogo = config[item.key];
                  return (
                    <div
                      key={item.key}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2"
                    >
                      {currentLogo ? (
                        <img
                          src={currentLogo}
                          alt={item.label}
                          className="h-10 max-w-[110px] object-contain rounded"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">{item.label}</span>
                      )}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <label className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>{currentLogo ? 'Cambiar' : 'Subir'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              void handleLogoUpload(item.key, e.target.files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {currentLogo && (
                          <button
                            type="button"
                            onClick={() => updateConfigField(item.key, '')}
                            aria-label={`Quitar ${item.label}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Selector de Alcance */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5 space-y-2">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              1. Alcance del reporte
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setScope('particular')}
                className={`min-h-[42px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  scope === 'particular'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Particular</span>
              </button>
              <button
                type="button"
                onClick={() => setScope('edificio')}
                className={`min-h-[42px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  scope === 'edificio'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>Por Edificio</span>
              </button>
              <button
                type="button"
                onClick={() => setScope('general')}
                className={`min-h-[42px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  scope === 'general'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>General</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              {scope === 'particular'
                ? '2. Seleccionar activación particular'
                : scope === 'edificio'
                ? '2. Seleccionar edificio o sector'
                : '2. Resumen de exportación general'}
            </label>

            {scope === 'particular' && (
              <select
                value={effectiveSelectedId}
                onChange={(e) => setSelectedIncidentId(e.target.value)}
                disabled={incidents.length === 0}
                className="w-full min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm disabled:opacity-50"
              >
                {incidents.length === 0 ? (
                  <option value="">No hay activaciones registradas</option>
                ) : (
                  incidents.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.incidentCode} · {inc.edificio} ({inc.nivel}) · {formatShortDate(inc.fechaHora)}
                    </option>
                  ))
                )}
              </select>
            )}

            {scope === 'edificio' && (
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                <select
                  value={selectedEdificio}
                  onChange={(e) => setSelectedEdificio(e.target.value as EdificioSector)}
                  className="flex-1 min-h-[46px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  {EDIFICIOS_META.map((ed) => {
                    const count = incidents.filter((i) => i.edificio === ed.id).length;
                    return (
                      <option key={ed.id} value={ed.id}>
                        {ed.id} ({count} {count === 1 ? 'alarma' : 'alarmas'})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {scope === 'general' && (
              <div className="min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between text-xs sm:text-sm">
                <span className="text-slate-700 dark:text-slate-300">
                  Incluye todas las activaciones registradas en todos los edificios.
                </span>
                <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white shrink-0 ml-3">
                  {total} {total === 1 ? 'alarma' : 'alarmas'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Botones de Exportación */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Registros incluidos: <strong className="text-slate-900 dark:text-white">{targetIncidents.length}</strong>
            {' · '}
            Conformidad global: <strong className="text-slate-900 dark:text-white">{tasaConformidad}%</strong>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              disabled={busyAction !== null || targetIncidents.length === 0}
              onClick={() => void handleOpenPdfPreview()}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>{busyAction === 'pdf' ? 'Preparando PDF...' : 'Vista Previa / PDF'}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null || targetIncidents.length === 0}
              onClick={() => void handleExportExcel()}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{busyAction === 'excel' ? 'Generando Excel...' : 'Exportar Excel (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={onExportCsv}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>CSV</span>
            </button>
          </div>
        </div>
      </section>

      {/* Desglose Operativo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Incidentes por Edificio / Sector
          </h3>
          <div className="space-y-3">
            {EDIFICIOS_META.map((ed) => {
              const count = incidents.filter((i) => i.edificio === ed.id).length;
              const inc = incidents.filter(
                (i) => i.edificio === ed.id && i.incumplimientoProcedimiento,
              ).length;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={ed.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {ed.id}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {count} eventos{inc > 0 ? ` · ${inc} incumpl.` : ''}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-rose-600 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
            Clasificación por Tipo de Alarma
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {TIPOS_ALARMA.map((tipo) => {
              const count = incidents.filter((i) => i.tipo === tipo).length;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div
                  key={tipo}
                  className="py-3 flex items-center justify-between text-sm"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {tipo}
                  </span>
                  <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Modal de Vista Previa e Impresión PDF */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex flex-col print-overlay-root">
          <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 no-print shrink-0">
            <div className="min-w-0">
              <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {scopeTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {previewIncidents.length}{' '}
                {previewIncidents.length === 1 ? 'hoja de reporte' : 'hojas de reporte'} listas para imprimir o guardar como PDF
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir / Guardar PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Cerrar vista previa"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-8 print-scroll-reset">
            <div
              id="printReportArea"
              className="max-w-4xl mx-auto space-y-6"
            >
              {/* Carátula de Resumen Consolidado cuando hay más de un incidente o alcance edificio/general */}
              {scope !== 'particular' && previewIncidents.length > 0 && (
                <section className="bg-white text-slate-900 p-6 sm:p-8 border border-slate-200 rounded-xl shadow-sm space-y-4 print-page-break">
                  <div className="border-b-2 border-rose-600 pb-3 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        {scopeTitle}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Centro Cívico · Consolidado de Activaciones de Alarma
                      </p>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-600">
                      Generado: {new Date().toLocaleDateString('es-ES')} · Total: {previewIncidents.length}
                    </div>
                  </div>

                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b-2 border-rose-600 text-slate-700 font-bold">
                        <th className="py-2 px-2.5 text-left border-r border-slate-300">No. Reporte</th>
                        <th className="py-2 px-2.5 text-left border-r border-slate-300">Fecha</th>
                        <th className="py-2 px-2.5 text-left border-r border-slate-300">Edificio</th>
                        <th className="py-2 px-2.5 text-left border-r border-slate-300">Nivel</th>
                        <th className="py-2 px-2.5 text-left border-r border-slate-300">Tipo</th>
                        <th className="py-2 px-2.5 text-center">Incumplimiento</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewIncidents.map((inc) => (
                        <tr key={inc.id} className="border-b border-slate-300">
                          <td className="py-1.5 px-2.5 font-mono font-semibold border-r border-slate-300">
                            {inc.incidentCode}
                          </td>
                          <td className="py-1.5 px-2.5 font-mono tabular-nums border-r border-slate-300">
                            {formatShortDate(inc.fechaHora)}
                          </td>
                          <td className="py-1.5 px-2.5 border-r border-slate-300">{inc.edificio}</td>
                          <td className="py-1.5 px-2.5 border-r border-slate-300">{inc.nivel}</td>
                          <td className="py-1.5 px-2.5 border-r border-slate-300">{inc.tipo}</td>
                          <td
                            className={`py-1.5 px-2.5 text-center font-bold ${
                              inc.incumplimientoProcedimiento
                                ? 'bg-rose-50 text-rose-700'
                                : 'text-slate-700'
                            }`}
                          >
                            {inc.incumplimientoProcedimiento ? 'SÍ' : 'NO'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}

              {previewIncidents.map((inc, idx) => (
                <FormalAlarmReport
                  key={inc.id}
                  incident={inc}
                  photos={previewPhotos[inc.id] || []}
                  config={config}
                  pageBreakAfter={idx < previewIncidents.length - 1}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
